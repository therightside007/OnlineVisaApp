const Category = require("../../models/Category");
const AgentVisaPrice = require('../../models/AgentVisaPrice');
const Application = require('../../models/Application');

const fetch = async (req, res) => {
    const categories = await Category.find().sort({name: 1});
    res.json(categories);
}

const fetchById = async (req, res) => {

}

const fetchNotById = async (req, res) => {
    const { id } = req.params;
    const categories = await Category.find({ _id: { $ne: id }}).sort({ name: 1 }).lean();
    let _categories = [];
    for (let category of categories) {
        const priceCount = await AgentVisaPrice.find({ category: category._id }).count();
        if (priceCount > 0) {
            _categories.push(category);
        }
    }
    res.json(_categories);
}

const create = async (req, res) => {
    try {
        let data = req.body;
        await Category.create(data);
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
        await Category.findByIdAndUpdate(id, data);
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
        const agentVisaPrices = await AgentVisaPrice.find({ _id: id });
        for (let agentVisaPrice of agentVisaPrices) {
            await Application.deleteMany({
                "persons.visaType": agentVisaPrice.visaType
            });
        }
        await AgentVisaPrice.deleteMany({
            category: id
        });
        await Category.findByIdAndDelete(id);
        res.json({
            status: true,
            msg: 'Successfully deleted.'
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
    fetchById,
    fetchNotById,
    create,
    update,
    remove
}