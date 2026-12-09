using EventFlow.Data;
using EventFlow.DTOs;
using EventFlow.Models;
using EventFlow.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Controllers;

[ApiController]
[Route("api/categories")]
public class CategoriesController(AppDbContext db, ActivityLogger log) : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<CategoryDto>> GetAll() =>
        await db.Categories.OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.Events.Count))
            .ToListAsync();

    [Authorize(Roles = nameof(UserRole.Admin))]
    [HttpPost]
    public async Task<ActionResult<CategoryDto>> Create(CategoryRequest req)
    {
        var name = req.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name))
            return Conflict(new { message = "A category with this name already exists." });

        var cat = new Category { Name = name, Description = req.Description?.Trim() };
        db.Categories.Add(cat);
        log.Log(User.GetUserId(), "Category.Created", name);
        await db.SaveChangesAsync();
        return Ok(new CategoryDto(cat.Id, cat.Name, cat.Description, 0));
    }

    [Authorize(Roles = nameof(UserRole.Admin))]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CategoryDto>> Update(int id, CategoryRequest req)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();
        var name = req.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name && c.Id != id))
            return Conflict(new { message = "A category with this name already exists." });

        cat.Name = name;
        cat.Description = req.Description?.Trim();
        log.Log(User.GetUserId(), "Category.Updated", name);
        await db.SaveChangesAsync();
        return Ok(new CategoryDto(cat.Id, cat.Name, cat.Description, await db.Events.CountAsync(e => e.CategoryId == id)));
    }

    [Authorize(Roles = nameof(UserRole.Admin))]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();
        if (await db.Events.AnyAsync(e => e.CategoryId == id))
            return Conflict(new { message = "This category is used by existing events and cannot be deleted." });

        db.Categories.Remove(cat);
        log.Log(User.GetUserId(), "Category.Deleted", cat.Name);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
