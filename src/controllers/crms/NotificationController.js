const Notification = require('../../models/Notification');

const fetch = async (req, res) => {
    const { userId } = req.query;
    const notifications = await Notification.find({
        receiver: userId,
        isRead: false
    }).sort({ createdAt: -1 }).limit(20).populate('sender');

    res.json(notifications);
}

const update = async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        const notification = await Notification.findByIdAndUpdate(id, data);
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
const setReadAll = async (req, res) => {
    try {
        const { id } = req.params;
        const notifications = await Notification.updateMany({
            receiver: id
        }, {
            $set: {
                isRead: true
            }
        });
        res.json({
            status: true
        })
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        })
    }
}

module.exports = {
    fetch,
    update,
    setReadAll
}