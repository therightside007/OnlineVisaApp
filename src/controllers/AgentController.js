const bcrypt = require("bcrypt");
const User = require("../models/User");
const Currency = require('../models/Currency')

const register = async (req, res) => {
    try {
        let agent = req.body;
        let salt = bcrypt.genSaltSync(10);
        agent.plainPassword = agent.password;
        agent.password = bcrypt.hashSync(agent.password, salt);
        const currency = await Currency.findOne();
        agent.currency = currency._id;

        let user = await User.findOne({ email: agent.email });
        if (user) {
            res.json({
                status: false,
                msg: "The email already exists."
            });
        } else {
            agent = await User.create(agent);
            res.json({
                status: true,
                msg: "Successfully registered, Please wait until the super admin allowed it."
            });
        }
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}


module.exports = {
    register
}