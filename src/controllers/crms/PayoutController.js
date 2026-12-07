const StripeAccount = require("../../models/StripeAccount");
const GeneratedLinkPayoutHistory = require("../../models/GeneratedLinkPayoutHistory");

const fetch = async (req, res) => {
  try {
    const { adminId, accountId } = req.query;
    const stripeAccount = await StripeAccount.findById(accountId);
    const stripe = require("stripe")(stripeAccount.secretKey);
    const _payouts = await stripe.payouts.list({ limit: 100 });
    const payouts = [];
    for (let payout of _payouts.data) {
      const history = await GeneratedLinkPayoutHistory.findOne({
        stripeAccount: accountId,
        payoutId: payout.id,
        admin: adminId,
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
      payouts: payouts,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchById = async (req, res) => {
  try {
    const { id } = req.params;
    const { accountId } = req.query;
    const stripeAccount = await StripeAccount.findById(accountId);
    const stripe = require("stripe")(stripeAccount.secretKey);
    const payout = await stripe.payouts.retrieve(id);

    return res.json({
      status: true,
      payout,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchByIds = async (req, res) => {
  try {
    const { ids, accountId } = req.body;
    console.log(accountId);
    const stripeAccount = await StripeAccount.findById(accountId);
    const stripe = require("stripe")(stripeAccount.secretKey);
    const payoutPromises = ids.map((id, idx) => {
      return stripe.payouts.retrieve(id);
    });
    const payouts = await Promise.all(payoutPromises);
    return res.json({
      status: true,
      payouts: payouts,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const confirmPrint = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminId, accountId } = req.body; 
        await GeneratedLinkPayoutHistory.create({
            payoutId: id,
            admin: adminId,
            stripeAccount: accountId
        });
    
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
};
