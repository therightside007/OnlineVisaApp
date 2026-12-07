const Occupation = require("../../models/Occupation");
const Application = require('../../models/Application');

const fetch = async (req, res) => {
    let types = await Occupation.find();
    return res.json(types);
}

const create = async (req, res) => {
    try {
        let data = req.body;
        await Occupation.create(data);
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
        await Occupation.findByIdAndUpdate(id, data);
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
            'persons.occupation': id
        });
        await Occupation.findByIdAndDelete(id);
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
