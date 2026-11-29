const mongoose = require('mongoose');
const Category = require('../models/category');
const Item = require('../models/item');
const cloudinary = require('../config/cloudinaryConfig');
const { cleanupTempFile } = require('../utils/fileHelper');

// Add a new category
exports.addCategory = async (req, res) => {
  try {
    const name = req.body.name?.trim();
    if (!name) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Image file is required' });
    }

    const existing = await Category.findOne({ name: new RegExp(`^${name}$`, 'i') });
    if (existing) {
      return res.status(400).json({ message: 'Category already exists' });
    }

    const result = await cloudinary.uploader.upload(req.file.path);
    const newCategory = new Category({
      name,
      image: result.secure_url,
    });

    const savedCategory = await newCategory.save();
    return res.status(201).json(savedCategory);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  } finally {
    cleanupTempFile(req.file?.path);
  }
};

// Update an existing category
exports.updateCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (req.body.name?.trim()) {
      category.name = req.body.name.trim();
    }

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path);
      category.image = result.secure_url;
    }

    const updatedCategory = await category.save();
    return res.status(200).json(updatedCategory);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  } finally {
    cleanupTempFile(req.file?.path);
  }
};

// Delete a category
exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const items = await Item.find({ categoryId: category._id });
    if (items.length > 0) {
      return res.status(400).json({ message: 'Cannot delete category with associated items' });
    }

    await category.deleteOne();
    return res.status(200).json({ message: 'Category deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// Get all categories with items
exports.getAllCategories = async (req, res) => {
  try {
    const [categories, items] = await Promise.all([
      Category.find().sort({ name: 1 }).lean(),
      Item.find().populate('categoryId', 'name').lean(),
    ]);

    const categoriesWithItems = categories.map((category) => ({
      ...category,
      items: items.filter(
        (item) =>
          item.categoryId &&
          item.categoryId._id &&
          item.categoryId._id.toString() === category._id.toString()
      ),
    }));

    return res.status(200).json(categoriesWithItems);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// Fetch lightweight category list (with both _id and id for client compatibility)
exports.getCategoriesOnly = async (req, res) => {
  try {
    const categories = await Category.find({}, '_id name image').sort({ name: 1 }).lean();

    const formattedCategories = categories.map((category) => ({
      _id: category._id,
      id: category._id,
      name: category.name,
      image: category.image || '',
    }));

    return res.json(formattedCategories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

// Get category by ID
exports.getCategoryById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid category ID' });
    }
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    return res.json(category);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
