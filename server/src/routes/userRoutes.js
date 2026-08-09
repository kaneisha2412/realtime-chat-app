'use strict';

const express = require('express');

const userController = require('../controllers/userController');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/', asyncHandler(userController.getOnlineUsers));

module.exports = router;
