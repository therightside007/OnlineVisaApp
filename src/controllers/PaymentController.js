const Setting = require("../models/Setting");

const getPaymentKey = async (req, res) => {
    const setting = await Setting.findOne();
    return res.json({
        STRIPE_PRIVATE_KEY_AGENT : setting.STRIPE_PRIVATE_KEY_AGENT ?? process.env.STRIPE_PRIVATE_KEY_AGENT,
        STRIPE_PRIVATE_KEY: setting.STRIPE_PRIVATE_KEY ?? process.env.STRIPE_PRIVATE_KEY
    }); 
}


const createPaymentIntent = async (req, res) => {
    let { amount } = req.body;
    const setting = await Setting.findOne();
    const stripe = require("stripe")((setting !== null && setting.STRIPE_SECRET_KEY) ? setting.STRIPE_SECRET_KEY : process.env.STRIPE_SECRET_KEY);
    const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: "usd",
        automatic_payment_methods: {
            enabled: true
        }
    });
    res.json({
        clientSecret: paymentIntent.client_secret
    });
}

module.exports = {
    getPaymentKey,
    createPaymentIntent
}
