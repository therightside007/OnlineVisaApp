const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const GlobalContact = require('../models/GlobalContact');
const GlobalCommunication = require('../models/GlobalCommunication')

const login = async (req, res) => {
    const { ref, password } = req.body;
    const globalContact = await GlobalContact.findOne({ ref: ref }).populate(['application', 'user']);

    if (globalContact) {
        if (password == globalContact.password) {

            return res.json({
                status: true,
                contact: globalContact,
                msg: "Successfully logged in."
            });

        } else {
            return res.json({
                status: false,
                msg: "Password is incorrect. please try again."
            })
        }
    } else {
        return res.json({
            status: false,
            msg: "The communication channel is not available"
        });
    }
}

const getMessages = async (req, res) => {
    try {
        const { sender, receiver, global, user } = req.query;
        await GlobalCommunication.updateMany({
            global: global,
            user: user,
            sender: sender,
            isSeen: false
        }, {
            isSeen: true
        });

        const messages = await GlobalCommunication.find({
            global: global,
            user: user,
            $or: [{
                sender: "global",
                receiver: "user"
            }, {
                sender: "user",
                receiver: "global"
            }]
        }).populate(["global", "user"]);

        const contact = await GlobalContact.findById(global);

        res.json({
            status: true,
            isEnd: contact.isEnd,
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
                    const filename = path.parse(attach.filename).name + "_1.jpg";
                    await sharp(attach.path).jpeg({ quality: 90 })
                        .toFile(path.resolve(attach.destination, '../../uploads/message_file', filename));
                    fs.unlinkSync(attach.path);
                    attachments.push(filename);
                } else {
                    attachments.push(attach.filename);
                }
            }
        }

        let message = await GlobalCommunication.create({
            ...data,
            attachments
        });
        message = await GlobalCommunication.findById(message._id);

        res.json({
            status: true,
            message: message
        })
    } catch (err) {
        res.json({
            status: true,
            message: err.message
        });
    }
}

module.exports = {
    login,
    saveMessage,
    getMessages
}