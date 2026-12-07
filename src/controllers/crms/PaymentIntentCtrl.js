const StripeAccount = require("../../models/StripeAccount");

const fetch = async (req, res) => {
  try {
    const { adminId, accountId } = req.query;
    const stripeAccount = await StripeAccount.findById(accountId);
    const stripe = require("stripe")(stripeAccount.secretKey);
    const { data: paymentIntents } = await stripe.charges.list({ limit: 100 });
    return res.json({
      status: true,
      paymentIntents,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchById = async (req, res) => {
    return res.json('');
}

const fetchByIds = async (req, res) => {
    return res.json('')
}

const confirmPrint = async (req, res) => {
    return res.json('')
}

module.exports = {
    fetch,
    fetchById,
    fetchByIds,
    confirmPrint
}