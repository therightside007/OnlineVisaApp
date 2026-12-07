const ReferralLink = require("../../models/ReferralLink")

const fetch = async (req, res) => {
    const referralLinks = await ReferralLink.find();
    return res.json(referralLinks);
}

const fetchById = async (req, res) => {
    const { id } = req.params;
    const referralLink = await ReferralLink.findById(id);
    return res.json(referralLink)
}

const update = async (req, res) => {
    try {
        const { id } = req.params;
        const body = req.body;
        await ReferralLink.findByIdAndUpdate(id, body);
        return res.json({
            status: true,
            msg: "Successfully updated."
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
    update
}