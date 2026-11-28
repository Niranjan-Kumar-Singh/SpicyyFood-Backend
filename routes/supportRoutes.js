const express = require('express');
const {
  submitContactMessage,
  getContactMessages,
  subscribeNewsletter,
} = require('../controllers/supportController');
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/contact', submitContactMessage);
router.get('/contact', authenticateUser, isAdmin, getContactMessages);
router.post('/newsletter', subscribeNewsletter);

module.exports = router;
