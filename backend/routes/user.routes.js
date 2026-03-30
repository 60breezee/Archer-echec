const express = require("express");
const { getDashboard, getProfile, updateProfile } = require("../controllers/user.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(protect);
router.get("/me", getProfile);
router.get("/dashboard", getDashboard);
router.patch("/me", updateProfile);

module.exports = router;
