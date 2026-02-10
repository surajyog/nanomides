import express from 'express';
import db from '../database/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Get all task type categories and types for user
router.get('/', (req, res) => {
  try {
    // Get categories (both default and user's custom)
    const categoriesStmt = db.prepare(`
      SELECT * FROM task_type_categories 
      WHERE user_id = ? OR is_default = 1
      ORDER BY sort_order, created_at
    `);
    const categories = categoriesStmt.all(req.user.id);
    
    // Get task types for each category
    const typesStmt = db.prepare(`
      SELECT * FROM task_types 
      WHERE category_id = ? AND (user_id = ? OR is_default = 1)
      ORDER BY sort_order, created_at
    `);
    
    const result = categories.map(category => ({
      id: category.id,
      category: category.name,
      icon: category.icon,
      color: category.color,
      isDefault: category.is_default === 1,
      tasks: typesStmt.all(category.id, req.user.id).map(type => ({
        id: type.id,
        name: type.name,
        description: type.description,
        icon: type.icon,
        isWriter: type.is_writer === 1,
        isDefault: type.is_default === 1
      }))
    }));
    
    res.json({
      success: true,
      taskTypes: result
    });
  } catch (error) {
    console.error('Get task types error:', error);
    res.status(500).json({ error: 'Failed to get task types' });
  }
});

// Create custom category
router.post('/categories', (req, res) => {
  try {
    const { name, icon, color } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Category name required' });
    }
    
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO task_type_categories (
        id, user_id, name, icon, color, is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `);
    
    stmt.run(id, req.user.id, name, icon || 'Folder', color || 'blue', now, now);
    
    res.status(201).json({
      success: true,
      category: {
        id,
        name,
        icon: icon || 'Folder',
        color: color || 'blue',
        isDefault: false,
        tasks: []
      }
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update category
router.put('/categories/:id', (req, res) => {
  try {
    const { name, icon, color } = req.body;
    
    // Check if category belongs to user
    const checkStmt = db.prepare('SELECT * FROM task_type_categories WHERE id = ? AND user_id = ?');
    const category = checkStmt.get(req.params.id, req.user.id);
    
    if (!category) {
      return res.status(404).json({ error: 'Category not found or access denied' });
    }
    
    const updates = [];
    const values = [];
    
    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    if (icon) {
      updates.push('icon = ?');
      values.push(icon);
    }
    if (color) {
      updates.push('color = ?');
      values.push(color);
    }
    
    updates.push('updated_at = ?');
    values.push(Date.now());
    values.push(req.params.id);
    
    const stmt = db.prepare(`UPDATE task_type_categories SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    res.json({
      success: true,
      message: 'Category updated'
    });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete category
router.delete('/categories/:id', (req, res) => {
  try {
    // Check if category belongs to user and is not default
    const checkStmt = db.prepare('SELECT * FROM task_type_categories WHERE id = ? AND user_id = ? AND is_default = 0');
    const category = checkStmt.get(req.params.id, req.user.id);
    
    if (!category) {
      return res.status(404).json({ error: 'Category not found, access denied, or cannot delete default category' });
    }
    
    const stmt = db.prepare('DELETE FROM task_type_categories WHERE id = ?');
    stmt.run(req.params.id);
    
    res.json({
      success: true,
      message: 'Category deleted'
    });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Create custom task type
router.post('/types', (req, res) => {
  try {
    const { categoryId, name, description, icon, isWriter } = req.body;
    
    if (!categoryId || !name || !description) {
      return res.status(400).json({ error: 'Category ID, name, and description required' });
    }
    
    // Verify category exists and user has access
    const checkStmt = db.prepare('SELECT * FROM task_type_categories WHERE id = ? AND (user_id = ? OR is_default = 1)');
    const category = checkStmt.get(categoryId, req.user.id);
    
    if (!category) {
      return res.status(404).json({ error: 'Category not found or access denied' });
    }
    
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO task_types (
        id, category_id, user_id, name, description, icon, is_writer, is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    
    stmt.run(
      id,
      categoryId,
      req.user.id,
      name,
      description,
      icon || 'FileText',
      isWriter ? 1 : 0,
      now,
      now
    );
    
    res.status(201).json({
      success: true,
      taskType: {
        id,
        name,
        description,
        icon: icon || 'FileText',
        isWriter: !!isWriter,
        isDefault: false
      }
    });
  } catch (error) {
    console.error('Create task type error:', error);
    res.status(500).json({ error: 'Failed to create task type' });
  }
});

// Update task type
router.put('/types/:id', (req, res) => {
  try {
    const { name, description, icon, isWriter } = req.body;
    
    // Check if task type belongs to user
    const checkStmt = db.prepare('SELECT * FROM task_types WHERE id = ? AND user_id = ?');
    const taskType = checkStmt.get(req.params.id, req.user.id);
    
    if (!taskType) {
      return res.status(404).json({ error: 'Task type not found or access denied' });
    }
    
    const updates = [];
    const values = [];
    
    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    if (description) {
      updates.push('description = ?');
      values.push(description);
    }
    if (icon) {
      updates.push('icon = ?');
      values.push(icon);
    }
    if (typeof isWriter !== 'undefined') {
      updates.push('is_writer = ?');
      values.push(isWriter ? 1 : 0);
    }
    
    updates.push('updated_at = ?');
    values.push(Date.now());
    values.push(req.params.id);
    
    const stmt = db.prepare(`UPDATE task_types SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    res.json({
      success: true,
      message: 'Task type updated'
    });
  } catch (error) {
    console.error('Update task type error:', error);
    res.status(500).json({ error: 'Failed to update task type' });
  }
});

// Delete task type
router.delete('/types/:id', (req, res) => {
  try {
    // Check if task type belongs to user and is not default
    const checkStmt = db.prepare('SELECT * FROM task_types WHERE id = ? AND user_id = ? AND is_default = 0');
    const taskType = checkStmt.get(req.params.id, req.user.id);
    
    if (!taskType) {
      return res.status(404).json({ error: 'Task type not found, access denied, or cannot delete default type' });
    }
    
    const stmt = db.prepare('DELETE FROM task_types WHERE id = ?');
    stmt.run(req.params.id);
    
    res.json({
      success: true,
      message: 'Task type deleted'
    });
  } catch (error) {
    console.error('Delete task type error:', error);
    res.status(500).json({ error: 'Failed to delete task type' });
  }
});

// Reset to defaults (delete all custom categories and types)
router.post('/reset', (req, res) => {
  try {
    // Delete all custom task types
    const deleteTypesStmt = db.prepare('DELETE FROM task_types WHERE user_id = ? AND is_default = 0');
    deleteTypesStmt.run(req.user.id);
    
    // Delete all custom categories
    const deleteCategoriesStmt = db.prepare('DELETE FROM task_type_categories WHERE user_id = ? AND is_default = 0');
    deleteCategoriesStmt.run(req.user.id);
    
    res.json({
      success: true,
      message: 'Task types reset to defaults'
    });
  } catch (error) {
    console.error('Reset task types error:', error);
    res.status(500).json({ error: 'Failed to reset task types' });
  }
});

export default router;
