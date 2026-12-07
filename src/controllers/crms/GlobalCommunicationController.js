const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const GlobalContact = require('../../models/GlobalContact');
const GlobalCommunication = require('../../models/GlobalCommunication');

const getContacts = async (req, res) => {
    try {
        const { id, search } = req.query;
        const users = await GlobalContact.find({
            user: id,
            $or: [{
                firstName: new RegExp(search, 'i')
            }, {
                lastName: new RegExp(search, 'i')
            }]
        });
    
        let contacts = [];
        for (let user of users) {
            const lastMsg = await GlobalCommunication.findOne({
                global: user._id,
                user: id,
                sender: "global",
                receiver: "user"
            }).sort({ createdAt: -1 });
    
            const cnt = await GlobalCommunication.find({ 
                global: user._id,
                user: id,
                sender: "global",
                receiver: "user",
                isSeen: false
            }).count();
    
            contacts.push({
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                role: "global",
                lastMsg: lastMsg,
                unSeenCount: cnt
            });
        }
    
        res.json(contacts);
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const getContactById = async (req, res) => {

}

const getPendingCommunications = async (req, res) => {
    const { applicationId } = req.query;
    const pendingCommunicationCount = await GlobalContact.find({
        application: applicationId,
        isEnd: false
    }).count();

    res.json(pendingCommunicationCount);
}

const getMessages = async (req, res) => {
    try {
        const { global, user, sender, receiver } = req.query;
        await GlobalCommunication.updateMany({
            global: global,
            user: user,
            sender: "user",
            receiver: "global",
            isSeen: false
        }, {
            isSeen: true
        });

        const messages = await GlobalCommunication.find({
            global: global,
            user: user,
            $or: [{
                sender: sender,
                receiver: receiver
            }, {
                sender: receiver,
                receiver: sender
            }]
        }).populate(['global', 'user']);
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
        });
    } catch (err) {
        res.json({
            status: true,
            message: err.message
        });
    }
}

const readAllMessages = async (req, res) => {
    try {
        const { global, user } = req.body;
        await GlobalCommunication.updateMany({
            global,
            user,
            receiver: "user"
        }, { isSeen: true });
        res.json({status: true});
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const endChat = async (req, res) => {
    try {
        const { global, user, sender, receiver, text } = req.query;
        await GlobalContact.findByIdAndUpdate(global, {
            isEnd: true
        });
        await GlobalCommunication.create({
            global,
            user,
            sender,
            receiver,
            text
        });

        res.json({
            status: true,
            msg: "Successfully ended."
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
    getContactById,
    getPendingCommunications,
    getMessages,
    saveMessage,
    readAllMessages,
    endChat
}