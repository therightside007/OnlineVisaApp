const ReferralSetting = require("../../models/ReferralSetting");

const fetch = async (req, res) => {
    const settings = await ReferralSetting.find();
    return res.json(settings);
}

const fetchById = async (req, res) => {
    const { id } = req.params;
    const setting = await ReferralSetting.findById(id);
    return res.json(setting);
}

const create = async (req, res) => {
    try {
        const data = req.body;
        const exist = await ReferralSetting.findOne({ country: data.country });
        if (exist) {
            return res.json({
                status: false,
                msg: 'The setting already exists.'
            })
        } else {
            await ReferralSetting.create(data);
            return res.json({
                status: true,
                msg: "Successfully created."
            })
        }
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const update = async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body;
        const exist = await ReferralSetting.findOne({
            _id: { $ne: id },
            country: data.country
        })

        if (exist) {
            return res.json({
                status: false,
                msg: 'The setting already exists.'
            })
        } else {
            await ReferralSetting.findByIdAndUpdate(id, data);
            return res.json({
                status: true,
                msg: 'Successfully updated.'
            });
        }
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const remove = async (req, res) => {
    try {
        const { id } = req.params;
        await ReferralSetting.findByIdAndDelete(id);

        return res.json({
            status: true,
            msg: "Successfully deleted."
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

module.exports = {
    fetch,
    fetchById,
    create,
    update,
    remove
}