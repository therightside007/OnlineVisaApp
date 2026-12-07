const Setting = require('../../models/Setting')
const AgentPayoutHistory = require("../../models/AgentPayoutHistory");

const fetch = async (req, res) => {
    try {
        const { adminId } = req.query;
        const setting = await Setting.findOne()
        const stripe = require('stripe')(
            setting !== null && setting.STRIPE_SECRET_KEY_AGENT
            ? setting.STRIPE_SECRET_KEY_AGENT
            : process.env.STRIPE_SECRET_KEY_AGENT
        )
        const _payouts = await stripe.payouts.list({ limit: 100 });
        const payouts = [];
        for (let payout of _payouts.data) {
            const history = await AgentPayoutHistory.findOne({
                payoutId: payout.id,
                admin: adminId
            });

            if (history) {
                payout.isPrinted = true;
                payout.printedAt = history.createdAt;
            } else {
                payout.isPrinted = false;
            }
            payouts.push(payout);
        }

        return res.json({
            status: true,
            payouts: payouts
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        })
    }
}

const fetchById = async (req, res) => {
    try {
        const { id } = req.params;
        const setting = await Setting.findOne()
        const stripe = require('stripe')(
            setting !== null && setting.STRIPE_SECRET_KEY_AGENT
            ? setting.STRIPE_SECRET_KEY_AGENT
            : process.env.STRIPE_SECRET_KEY_AGENT
        )

        const payout = await stripe.payouts.retrieve(id)
        console.log(payout)
        return res.json({
            status: true,
            payout
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        })
    }
}

const fetchByIds = async (req, res) => {
    try {
        const { ids } = req.body;
        const setting = await Setting.findOne()
        const stripe = require('stripe')(
            setting !== null && setting.STRIPE_SECRET_KEY_AGENT
            ? setting.STRIPE_SECRET_KEY_AGENT
            : process.env.STRIPE_SECRET_KEY_AGENT
        )
        
        const payoutPromises = ids.map((id, idx) => {
            return stripe.payouts.retrieve(id)
        });
        const payouts = await Promise.all(payoutPromises);
        return res.json({
            status: true,
            payouts: payouts
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const confirmPrint = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminId } = req.body;
        await AgentPayoutHistory.create({
            payoutId: id,
            admin: adminId
        })

        return res.json({
            status: true
        });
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
    fetchByIds,
    confirmPrint
}