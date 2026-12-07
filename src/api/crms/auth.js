const express = require("express");
const path = require("path");
const router = express.Router();
const AuthCtrl = require("../../controllers/crms/AuthController");
const multer = require("multer");

const avatarStorage = multer.diskStorage({
    destination: function(req, file, cb) {
        cb(null, "uploads/avatars/")
    },
    filename: function(req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname));
    }
})

const avatarUpload = multer({ storage: avatarStorage });

router.post("/login", AuthCtrl.login);
router.get("/me", AuthCtrl.me);
router.get('/:id', AuthCtrl.getUserById);
router.put('/profile/:id', avatarUpload.single('avatar'), AuthCtrl.updateProfile);
router.put("/password/:id", AuthCtrl.changePassword);
router.post('/verify', AuthCtrl.verifyEmail);
router.post('/valid-token', AuthCtrl.validToken);
router.post('/reset-password', AuthCtrl.resetPassword);
router.post('/enable-2fa', AuthCtrl.enable2FA);
router.post('/confirm-enable-2fa', AuthCtrl.confirmEnable2FA);
router.post('/disable-2fa', AuthCtrl.disable2FA);
router.post('/verify-2fa', AuthCtrl.verify2FA);
module.exports = router;