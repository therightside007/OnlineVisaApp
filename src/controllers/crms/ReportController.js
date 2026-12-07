const User = require("../../models/User");
const Announcement = require("../../models/Announcement");
const Communication = require("../../models/Communication");
const Application = require("../../models/Application");
const Contact = require("../../models/Contact");
const GlobalContact = require('../../models/GlobalContact');
const GlobalCommunication = require('../../models/GlobalCommunication');
const YasinAirBook = require("../../models/YasinAirBook");

const fetch = async (req, res) => {

}

const fetchById = async (req, res) => {

}

const getPendingCounts = async (req, res) => {
    let { userId } = req.query;
    let announcementUnreadCnt = 0;
    let user = await User.findById(userId);
    if (user.role === "staff" || user.role === "agent") {
        announcementUnreadCnt = await Announcement.find({
            type: user.role,
            users: { $nin: user._id }
        }).count();
    }

    let applicationUnreadCnt = 0;
    if (user.role === 'staff' || user.role === 'treatment') {
        applicationUnreadCnt = await Application.find({
            isDeleted: false,
            staff: userId,
            status: 5
        }).count();
    } else if (user.role == 'admin' || user.role == 'super_admin') {
        applicationUnreadCnt = await Application.find({
            isDeleted: false,
            "$or": [{
                status: 3
            }, {
                status: 4
            }]
        }).count();
    }

    // Communication Unread Count
    let communicationUnreadCnt = 0,
        users = [];
    if (user.role === "admin" || user.role == "super_admin") {
        users = await User.find({
            $and: [{
                status: true
            }, {
                $or: [{
                    role: "agent"
                }, {
                    role: "staff"
                }]
            }]
        });
    } else if (user.role === "agent") {
        let applications = await Application.find({
            agent: userId
        }).select({ staff: true });

        let staffIds = applications.map(appliation => appliation.staff);

        users = await User.find({
            $and: [{
                status: true
            }, {
                $or: [{
                    role: "admin"
                }, {
                    _id: { $in: staffIds },
                    role: "staff"
                }]
            }]
        }).sort({ role: 1 });
    } else if (user.role === "staff") {
        let applications = await Application.find({
            by: "agent",
            staff: userId
        }).select({ agent: true });
        let agentIds = applications.map(application => application.agent);
        users = await User.find({ 
            $and: [{
                status: true
            }, {
                $or: [{
                    role: "admin"
                }, {
                    _id: { $in: agentIds },
                    role: "agent"
                }]
            }]
        }).sort({ role: 1 });
    }
    
    for (receiver of users) {
        let cnt = await Communication.find({ sender: receiver._id, receiver: user._id, isSeen: false }).count();
        communicationUnreadCnt += cnt;
    }

    let globalCommunicationUnreadCnt = 0;
    let contacts = await GlobalContact.find({
        user: userId
    });

    for (let contact of contacts) {
        let cnt = await GlobalCommunication.find({ 
            global: contact._id,
            user: userId,
            sender: "global",
            receiver: "user",
            isSeen: false
        }).count();
        globalCommunicationUnreadCnt += cnt;
    }

    // Cancelling Application Count
    let cancellingApplicationCnt = 0;
    let cancelApplicationCnt = 0;
    if (user.role == "super_admin" || user.role == "admin") {
        cancellingApplicationCnt += await Application.find({
            status: 7,
            // "$or": [{
            //     status: 7
            // }, {
            //     status: 8,
            // }],
            cancelledReadUser: { $nin: userId }
        }).count();
        cancelApplicationCnt += await Application.find({
            status: 8,
            cancelledReadUser: { $nin: userId }
        }).count()
    } else if (user.role == "staff") {
        cancellingApplicationCnt += await Application.find({
            staff: userId,
            status: 7,
            cancellingReadUser: { $nin: userId }
        }).count();
        cancelApplicationCnt += await Application.find({
            staff: userId,
            status: 8,
            cancelledReadUser: { $nin: userId }
        }).count();
    } else if (user.role == "agent") {
        cancellingApplicationCnt += await Application.find({
            agent: userId,
            status: 7,
            cancellingReadUser: { $nin: userId }
        }).count();
        cancelApplicationCnt += await Application.find({
            agent: userId,
            status: 8,
            cancelledReadUser: { $nin: userId }
        }).count();
    }
    let contactUnreadCnt = 0;
    contactUnreadCnt = await Contact.find({
        isRead: false
    }).count();

    // New Other Booking Count
    let newOtherBookingCnt = 0;
    let newCancelledOtherBookingCnt = 0;
    if (user.role === "super_admin") {
        newOtherBookingCnt = await YasinAirBook.find({
            status: 'pending',
            isReadBySuperAdmin: false
        }).count();
        newCancelledOtherBookingCnt = await YasinAirBook.find({
            status: 'cancelled',
            isReadBySuperAdmin: false
        }).count();
    } else if (user.role === 'admin') {
        newOtherBookingCnt = await YasinAirBook.find({
            status: 'pending',
            isReadByAdmin: false
        }).count();
        newCancelledOtherBookingCnt = await YasinAirBook.find({
            status: 'cancelled',
            isReadByAdmin: false
        }).count();
    } else if (user.role === "staff") {
        newOtherBookingCnt = await YasinAirBook.find({
            staff: user._id,
            status: 'pending',
            isReadByStaff: false
        }).count()
        newCancelledOtherBookingCnt = await YasinAirBook.find({
            staff: user._id,
            status: 'cancelled',
            isReadByStaff: false
        }).count()
    } else if (user.role === "agent") {
        newOtherBookingCnt = await YasinAirBook.find({
            agent: user._id,
            status: 'confirmed',
            isReadByAgent: false
        }).count()
        newCancelledOtherBookingCnt = await YasinAirBook.find({
            agent: user._id,
            status: 'cancelled',
            isReadByAgent: false
        }).count()
    }

    res.json({
        applicationUnreadCnt,
        announcementUnreadCnt,
        communicationUnreadCnt,
        globalCommunicationUnreadCnt,
        cancellingApplicationCnt,
        cancelApplicationCnt,
        contactUnreadCnt,
        newOtherBookingCnt,
        newCancelledOtherBookingCnt
    });
}

module.exports = {
    fetch,
    fetchById,
    getPendingCounts
}