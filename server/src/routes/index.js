'use strict';

const express = require('express');

const healthController = require('../controllers/healthController');
const asyncHandler = require('../middleware/asyncHandler');
const messageRoutes = require('./messageRoutes');
const userRoutes = require('./userRoutes');

const router = express.Router();

router.get('/health', asyncHandler(healthController.getHealth));
router.use('/messages', messageRoutes);
router.use('/users', userRoutes);

module.exports = router;
