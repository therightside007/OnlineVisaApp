const fs = require('fs');
const path = require('path');
const sharp = require("sharp");
const User = require("../../models/User");
const Application = require("../../models/Application");
const Communication = require("../../models/Communication");

const getContacts = async (req, res) => {
    const { id, search } = req.query;
    const user = await User.findById(id);
    let users = [];
    let query = {
        $and: [{
            status: true
        }, {
            $or: [{
                firstName: new RegExp(search, 'i')
            }, {
                lastName: new RegExp(search, 'i')
            }, {
                nickName: new RegExp(search, 'i')
            },]
        }]
    };

    if (user.role === "admin") {
        query['$and'].push({
            '$or': [{ role: 'agent' }, { role: 'staff' }, { role: 'flight' }]
        });

        users = await User.find(query).sort({ role: 1 });
    } else if (user.role === "agent") {
        let staffIds = await Application.find({
            agent: id,
            staff: { $ne: undefined }
        }).select({ staff: true }).distinct('staff');
        query['$and'].push({
            '$or': [{ role: 'admin' }, { role: 'flight' }, { _id: { $in: staffIds }, role: 'staff' }]
        });
        users = await User.find(query).sort({ role: 1 });
    } else if (user.role === "staff") {
        let agentIds = await Application.find({
            by: "agent",
            staff: id
        }).select({ agent: true }).distinct('agent');
        query['$and'].push({
            '$or': [{ role: 'admin' }, { _id: { $in: agentIds }, role: 'agent' }]
        })
        users = await User.find(query).sort({ role: 1 });
    } else if (user.role === 'flight') {
        query['$and'].push({ role: 'agent' });
        users = await User.find(query).sort({ firstName: 1 });
    }

    let contacts = [];
    for (let receiver of users) {
        const lastMsg = await Communication.findOne({ sender: receiver._id, receiver: user._id }).sort({ createdAt: -1 });
        const cnt = await Communication.find({ sender: receiver._id, receiver: user._id, isSeen: false }).count();

        contacts.push({
            _id: receiver._id,
            firstName: receiver.firstName,
            lastName: receiver.lastName,
            nickName: receiver.nickName,
            email: receiver.email,
            avatar: receiver.avatar,
            role: receiver.role,
            lastMsg: lastMsg,
            unSeenCount: cnt
        });
    }

    res.json(contacts);
}

const getMessages = async (req, res) => {
    try {
        const { sender, receiver } = req.query;
        await Communication.updateMany({
            sender: sender,
            receiver: receiver,
            isSeen: false
        }, {
            isSeen: true
        });

        const messages = await Communication.find({
            $or: [{
                sender: sender,
                receiver: receiver
            }, {
                receiver: sender,
                sender: receiver
            }]
        }).populate(["sender", "receiver"]);

        res.json({
            status: true,
            messages: messages
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const saveMessage = async (req, res) => {
    try {
        const data = req.body;

        let attachments = [];
        if (typeof req.files !== 'undefined' && Object.keys(req.files).length > 0) {
            for (let attach of req.files.attachments) {
                if (attach.mimetype.includes('image')) {
                    let filename = path.parse(attach.filename).name + "_1.jpg";
                    await sharp(attach.path).jpeg({ quality: 90 })
                        .toFile(path.resolve(attach.destination, '../../uploads/message_file', filename));
                    if (fs.existsSync(attach.path)) {
                        fs.unlinkSync(attach.path);
                    }
                    attachments.push(filename);
                } else {
                    attachments.push(attach.filename)
                }
            }
        }
        let message = await Communication.create({
            ...data,
            attachments
        });
        message = await Communication.findById(message._id).populate(["sender", "receiver"]);

        res.json({
            status: true,
            message: message
        });
    } catch (err) {
        console.log("AAAA", err)
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const readAllMessages = async (req, res) => {
    try {
        const { receiver } = req.body;
        await Communication.updateMany({ sender: receiver }, { isSeen: true });
        res.json({
            status: true
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

module.exports = {
    getContacts,
    getMessages,
    saveMessage,
    readAllMessages
}