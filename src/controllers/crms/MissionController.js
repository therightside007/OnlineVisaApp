const Mission = require("../../models/Mission");
const Application = require('../../models/Application');

const fetch = async (req, res) => {
    const { search } = req.query; 
    const missions = await Mission.find({
        "name": new RegExp(search, "i")
    });
    res.json(missions);   
}

const create = async (req, res) => {
    try {
        let data = req.body;
        await Mission.create(data);
        res.json({
            status: true,
            msg: "Successfully created."
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const update = async (req, res) => {
    try {
        let { id } = req.params;
        let data = req.body;
        await Mission.findByIdAndUpdate(id, data);
        res.json({
            status: true,
            msg: "Successfully updated."
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

const remove = async (req, res) => {
    try {
        const { id } = req.params;
        await Application.deleteMany({
            "mission": id
        });
        await Mission.findByIdAndDelete(id);
        res.json({
            status: true,
            msg: "Successfully deleted."
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

module.exports = {
    fetch,
    create,
    update,
    remove
}