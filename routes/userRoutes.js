const express = require('express');
const router = express.Router();
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');
const {
  getUserProfile,
  updateUserProfile,
  changePassword,
  deleteUser,
  getAllUsers,
  getUserById,
  updateUserById,
  deleteUserById,
} = require('../controllers/userController');

router
  .route('/profile')
  .get(authenticateUser, getUserProfile)
  .put(authenticateUser, updateUserProfile);

router.put('/profile/change-password', authenticateUser, changePassword);
router.delete('/profile/delete', authenticateUser, deleteUser);

// Admin Routes
router.get('/all', authenticateUser, isAdmin, getAllUsers);

router
  .route('/:userId')
  .get(authenticateUser, isAdmin, getUserById)
  .put(authenticateUser, isAdmin, updateUserById)
  .delete(authenticateUser, isAdmin, deleteUserById);

module.exports = router;
