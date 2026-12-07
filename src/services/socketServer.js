const socket = require("socket.io");
const User = require("../models/User");
const Communication = require("../models/Communication");
const GlobalCommunication = require("../models/GlobalCommunication");
const Notification = require("../models/Notification");

let onlineUsers = [];
const init = (server) => {
  const io = socket(server, {
    cors: {
      origin: "*",
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    /****** JOIN ROOM WHEN LOGGING TO SITE ******/
    socket.on("joinRoom", (user) => {
      console.log("=======================JOIN_ROOM=======================");
      onlineUsers.push({
        id: user._id,
        socket: socket.id,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      });
      io.emit("onlineUsers", onlineUsers);
    });
    /****** JOIN ROOM WHEN LOGGING TO SITE ******/

    /*************** ONLINE USERS ***************/
    socket.on("onlineUsers", () => {
      io.emit("onlineUsers", onlineUsers);
    });

    socket.on("message", async (data) => {
      const users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users) {
        const message = await Communication.findOne({
          sender: data.sender,
          receiver: data.receiver,
        })
          .sort({ createdAt: -1 })
          .populate(["sender", "receiver"]);

        for (let user of users) {
          socket.to(user.socket).emit("message", message);
        }
      }
      if (Object.keys(data).length == 0) {
        socket.emit("message", {});
      }
    });

    socket.on("flightConfirm", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.sender);
      if (users.length) {
        let message = await Communication.findOne({
          sender: data.sender,
          receiver: data.receiver,
        })
          .sort({ createdAt: -1 })
          .populate(["sender", "receiver"]);

        for (let user of users) {
          socket.to(user.socket).emit("flightConfirm", message);
        }
      }
    });

    socket.on("flightPassport", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length) {
        let message = await Communication.findById(data.id).populate([
          "sender",
          "receiver",
        ]);
        for (let user of users) {
          socket.to(user.socket).emit("flightPassport", message);
        }
      }
    });

    /*************** NOTIFICATION ***************/
    socket.on("notification", async (data) => {
      try {
        let notification = await Notification.create(data);
        notification = await Notification.findById(notification._id).populate(
          "sender"
        );
        let users = onlineUsers.filter((user) => user.id === data.receiver);
        if (users.length) {
          for (let user of users) {
            socket.to(user.socket).emit("notification", notification);
          }
        }
      } catch (err) {
        console.log(err.message);
      }
    });
    /*************** Credit & Overdraft ****************/
    socket.on("credit", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length) {
        for (let user of users) {
          socket.to(user.socket).emit("credit", {});
        }
      }
    });
    /***************** Application ******************/
    socket.on("application", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length) {
        for (let user of users) {
          socket.to(user.socket).emit("application", {});
        }
      }
      socket.emit("application", {});
    });

    socket.on("applications", async (data) => {
      if (onlineUsers.length) {
        for (let user of onlineUsers) {
          socket.to(user.socket).emit("applications", {});
        }
      }
    });

    socket.on("globalMessage", async (data) => {
      let users = [];
      if (data.receiver == "user") {
        users = onlineUsers.filter((user) => user.id == data.user);
      } else {
        users = onlineUsers.filter((user) => user.id == data.global);
      }
      if (users) {
        const message = await GlobalCommunication.findOne({
          global: data.global,
          user: data.user,
          sender: data.sender,
          receiver: data.receiver,
        })
          .sort({ createdAt: -1 })
          .populate(["global", "user"]);

        for (let user of users) {
          socket.to(user.socket).emit("globalMessage", message);
        }
      }
      if (Object.keys(data).length == 0) {
        socket.emit("globalMessage", {});
      }
    });

    socket.on("endGlobalCommunication", async (data) => {
      let user = onlineUsers.find((user) => user.id == data.contact);
      if (user) {
        socket.to(user.socket).emit("endGlobalCommunication", {});
      }
    });
    /***************** Yasin Booking *****************/
    socket.on("yasin-booking", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length > 0) {
        for (let user of users) {
          socket.to(user.socket).emit("yasin-booking", {});
        }
      }
    });
    /*************** Irflight Booking Delay ***************/
    socket.on("irflight-delay", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length > 0) {
        for (let user of users) {
          socket.to(user.socket).emit("irflight-delay", data.data);
        }
      }
    });
    /************** Irflight Booking Cancel *************/
    socket.on("irflight-cancel", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length > 0) {
        for (let user of users) {
          socket.to(user.socket).emit("irflight-cancel", data.data);
        }
      }
    });
    /************** Irflight Booking Refund *************/
    socket.on("irflight-refund", async (data) => {
      let users = onlineUsers.filter((user) => user.id === data.receiver);
      if (users.length > 0) {
        for (let user of users) {
          socket.to(user.socket).emit("irflight-refund", {});
        }
      }
    });
    /****************** Announcement *******************/
    socket.on("announcement", async (data) => {
      let _users = [];
      if (data.type === "agents") {
        _users = await User.find({
          role: "agent",
        });
      } else if (data.type === "agent") {
        _users = await User.find({
          role: "agent",
          _id: { $in: data.agents },
        });
      } else if (data.type === "visa_group") {
        let query = { role: "agent" };
        if (!data.visaGroups.includes("all")) {
          query.category = { $in: data.visaGroups };
        }
        _users = await User.find(query);
      } else if (data.type === "irflight_group") {
        let query = { role: "agent" };
        if (!data.irflightGroups.includes("all")) {
          query.group = { $in: data.irflightGroups };
        }
        _users = await User.find(query);
      } else if (data.type === "staffs") {
        _users = await User.find({
          role: "staff",
        });
      }
      const users = onlineUsers.filter(
        (user) =>
          _users.findIndex(
            (_user) => _user._id.toString() === user.id.toString()
          ) !== -1
      );
      if (users.length) {
        for (let user of users) {
          socket.to(user.socket).emit("announcement", data);
        }
      }
    });

    socket.on("disconnect", () => {
      onlineUsers = onlineUsers.filter((user) => user.socket !== socket.id);
      io.emit("onlineUsers", onlineUsers);
    });
  });
};

module.exports = {
  init,
};
