const mongoose = require('mongoose');
const Item = require('../models/item');
const Category = require('../models/category');
const cloudinary = require('../config/cloudinaryConfig');
const { cleanupTempFile } = require('../utils/fileHelper');

const parseBoolean = (val) => {
  if (val === undefined || val === null || val === '') return undefined;
  return val === true || val === 'true';
};

// @desc Add a new item to the menu
// @route POST /api/items
// @access Private (Admin)
exports.addItem = async (req, res) => {
  try {
    const { name, description, price, categoryId, isBestSeller, isSpecial, isVeg, spiceLevel } = req.body;

    if (!name?.trim() || !description?.trim() || price === undefined || !categoryId) {
      return res.status(400).json({ message: 'Name, description, price, and category are required' });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ message: 'Price must be a valid positive number' });
    }

    const category = await Category.findById(categoryId);
    if (!category) return res.status(404).json({ message: 'Category not found' });

    if (!req.file) return res.status(400).json({ message: 'Image file is required' });

    const result = await cloudinary.uploader.upload(req.file.path);

    const newItem = new Item({
      name: name.trim(),
      description: description.trim(),
      price: numericPrice,
      categoryId,
      image: result.secure_url,
      isBestSeller: parseBoolean(isBestSeller) ?? false,
      isSpecial: parseBoolean(isSpecial) ?? false,
      isVeg: parseBoolean(isVeg) ?? true,
      spiceLevel: ['mild', 'medium', 'hot'].includes(spiceLevel) ? spiceLevel : 'medium',
    });

    const savedItem = await newItem.save();
    await savedItem.populate('categoryId', 'name');
    return res.status(201).json(savedItem);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  } finally {
    cleanupTempFile(req.file?.path);
  }
};

// @desc Fetch all items with optional filtering (?categoryId=&q=&bestSeller=true&special=true&veg=true)
// @route GET /api/items
// @access Public
exports.getAllItems = async (req, res) => {
  try {
    const { categoryId, q, bestSeller, special, veg } = req.query;
    const filter = {};

    if (categoryId) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({ message: 'Invalid categoryId' });
      }
      filter.categoryId = categoryId;
    }
    if (bestSeller === 'true') filter.isBestSeller = true;
    if (special === 'true') filter.isSpecial = true;
    if (veg === 'true') filter.isVeg = true;
    if (veg === 'false') filter.isVeg = false;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const items = await Item.find(filter).populate('categoryId', 'name').sort({ createdAt: -1 });
    return res.status(200).json(items);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc Fetch single item by ID
// @route GET /api/items/:id
// @access Public
exports.getItemById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid item ID' });
    }
    const item = await Item.findById(req.params.id).populate('categoryId', 'name');
    if (!item) return res.status(404).json({ message: 'Item not found' });
    return res.status(200).json(item);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc Fetch items by category
// @route GET /api/items/category/:categoryId
// @access Public
exports.getItemsByCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({ message: 'Invalid category ID' });
    }
    const items = await Item.find({ categoryId }).populate('categoryId', 'name');
    return res.status(200).json(items);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc Update an existing item
// @route PUT /api/items/:id
// @access Private (Admin)
exports.updateItem = async (req, res) => {
  try {
    const { name, description, price, categoryId, isBestSeller, isSpecial, isVeg, spiceLevel, isAvailable } = req.body;

    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    if (categoryId) {
      const category = await Category.findById(categoryId);
      if (!category) return res.status(404).json({ message: 'Category not found' });
      item.categoryId = categoryId;
    }

    if (name?.trim()) item.name = name.trim();
    if (description?.trim()) item.description = description.trim();
    if (price !== undefined && price !== '') {
      const numericPrice = Number(price);
      if (Number.isNaN(numericPrice) || numericPrice <= 0) {
        return res.status(400).json({ message: 'Price must be a valid positive number' });
      }
      item.price = numericPrice;
    }

    const parsedBest = parseBoolean(isBestSeller);
    const parsedSpecial = parseBoolean(isSpecial);
    const parsedVeg = parseBoolean(isVeg);
    const parsedAvailable = parseBoolean(isAvailable);

    if (parsedBest !== undefined) item.isBestSeller = parsedBest;
    if (parsedSpecial !== undefined) item.isSpecial = parsedSpecial;
    if (parsedVeg !== undefined) item.isVeg = parsedVeg;
    if (parsedAvailable !== undefined) item.isAvailable = parsedAvailable;
    if (['mild', 'medium', 'hot'].includes(spiceLevel)) item.spiceLevel = spiceLevel;

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path);
      item.image = result.secure_url;
    }

    const updatedItem = await item.save();
    await updatedItem.populate('categoryId', 'name');
    return res.status(200).json(updatedItem);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  } finally {
    cleanupTempFile(req.file?.path);
  }
};

// @desc Delete item by ID
// @route DELETE /api/items/:itemId
// @access Private (Admin)
exports.deleteItemById = async (req, res) => {
  try {
    const item = await Item.findByIdAndDelete(req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    return res.status(200).json({ message: 'Item deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
