const ContactMessage = require('../models/contactMessage');
const Newsletter = require('../models/newsletter');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @desc Submit a contact inquiry
// @route POST /api/support/contact
// @access Public
exports.submitContactMessage = async (req, res) => {
  const { name, email, message } = req.body;

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ message: 'Name, email, and message are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  try {
    const saved = await ContactMessage.create({
      name: name.trim(),
      email: normalizedEmail,
      message: message.trim(),
    });
    return res.status(201).json({
      message: 'Thank you for reaching out. Our team will get back to you soon.',
      inquiry: saved,
    });
  } catch (error) {
    console.error('Contact form error:', error);
    return res.status(500).json({ message: 'Unable to submit message right now' });
  }
};

// @desc Admin: List contact inquiries
// @route GET /api/support/contact
// @access Private (Admin)
exports.getContactMessages = async (req, res) => {
  try {
    const messages = await ContactMessage.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(messages);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch inquiries' });
  }
};

// @desc Subscribe email to newsletter
// @route POST /api/support/newsletter
// @access Public
exports.subscribeNewsletter = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();

  if (!email || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  try {
    const existing = await Newsletter.findOne({ email });
    if (existing) {
      return res.status(200).json({ message: 'You are already subscribed to SpicyyFood updates!' });
    }
    await Newsletter.create({ email });
    return res.status(201).json({ message: 'Subscribed successfully! Welcome to SpicyyFood.' });
  } catch (error) {
    console.error('Newsletter error:', error);
    return res.status(500).json({ message: 'Unable to subscribe right now' });
  }
};
