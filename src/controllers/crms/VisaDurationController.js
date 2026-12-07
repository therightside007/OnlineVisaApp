const VisaType = require('../../models/VisaType');
const Application = require('../../models/Application');
const VisaPrice = require('../../models/VisaPrice');
const AgentVisaPrice = require('../../models/AgentVisaPrice');
const VisaDuration = require("../../models/VisaDuration");

const fetch = async (req, res) => {
    let types = await VisaDuration.find();
    return res.json(types);
}

const create = async (req, res) => {
    try {
        let data = req.body;
        await VisaDuration.create(data);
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
        await VisaDuration.findByIdAndUpdate(id, data);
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
        const visaTypes = await VisaType.find({
            stay_duration: id
        });

        for (let visaType of visaTypes) {
            await Application.deleteMany({
                "persons.visaType": visaType
            });
            await VisaPrice.deleteMany({
                visaType: visaType
            });
            await AgentVisaPrice.deleteMany({
                visaType: visaType
            });
        }

        await VisaType.deleteMany({
            stay_duration: id
        });

        await VisaDuration.findByIdAndDelete(id);
        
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