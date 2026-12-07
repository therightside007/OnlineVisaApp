const mongoose = require('mongoose');

const NotificationSchema = mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    content: {
        type: String
    },
    subContent: {
        type: String
    },
    isRead: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

const Notification = mongoose.model('Notification', NotificationSchema);

module.exports = Notification;

/***
 * ============ Agent ==============
 * 1. When application is processed
 * 2. When application is approved
 * 3. When application is declined
 * 4. When getting a message from staff and admin and flight staff
 * ============ Admin ==============
 * 1. When receiving application from agent ========= applied
 * 2. When getting cancellation request from agent
 * 3. When getting a message from staff and agent
 * 4. When application is approved
 * 5. When application is declined
 * ============ Staff ==============
 * 1. When assigning application from admin ========== applied
 * 2. When getting a message from agent and admin
 * 3. When treatment staff assign application to the staff
 * 4. When agent send enquiry about flight to flight staff
 * ==================================
 * */
