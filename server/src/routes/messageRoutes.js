'use strict';

const express = require('express');

const messageController = require('../controllers/messageController');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/', asyncHandler(messageController.getMessages));
router.post('/', asyncHandler(messageController.postMessage));

module.exports = router;
