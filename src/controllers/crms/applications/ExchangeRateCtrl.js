const dvAxios = require("devergroup-request").default;
const axios = new dvAxios({
  autoUserAgent: true,
  axiosOpt: {
    timeout: 10000,
  },
});
const Setting = require("../../../models/Setting");
const ApplicationExchangeRate = require("../../../models/ApplicationExchangeRate");
const { visaAutoExchangeRateSchedule } = require("../../../services/schedule");

const fetch = async (req, res) => {
  const setting = await Setting.findOne();
  const exchangeRates = await ApplicationExchangeRate.find();
  return res.json({
    isVisaAutoExchangeRate: setting.IS_VISA_AUTO_EXCHANGE_RATE,
    exchangeRates,
  });
};

const fetchById = async (req, res) => { };

const create = async (req, res) => {
  try {
    const data = req.body;
    const exchangeRate = await ApplicationExchangeRate.findOne({
      baseCurrency: data.baseCurrency,
      currency: data.currency,
    });

    if (!exchangeRate) {
      await ApplicationExchangeRate.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The conversion rate already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateAutoRate = async (req, res) => {
  try {
    const { status } = req.body;
    await Setting.findOneAndUpdate(null, {
      IS_VISA_AUTO_EXCHANGE_RATE: status,
    });
    if (status) {
      const setting = await Setting.findOne();
      const { data } = await axios.instance.get(
        "https://openexchangerates.org/api/latest.json",
        {
          params: {
            app_id: setting.EXCHANGE_RATE_API_KEY,
            base: "USD",
            symbols: "GBP,EUR,CAD",
          },
        }
      );

      const usdRate = Number((1 / data.rates.GBP).toFixed(2));
      const cadRate = Number((data.rates.CAD / data.rates.GBP).toFixed(2));
      const eurRate = Number((data.rates.EUR / data.rates.GBP).toFixed(2));
      await ApplicationExchangeRate.deleteMany();
      await ApplicationExchangeRate.insertMany([
        {
          baseCurrency: "GBP",
          currency: "USD",
          rate: usdRate,
        },
        {
          baseCurrency: "GBP",
          currency: "CAD",
          rate: cadRate
        },
        {
          baseCurrency: "GBP",
          currency: "EURO",
          rate: eurRate,
        },
      ]);
      visaAutoExchangeRateSchedule.start();
    } else {
      visaAutoExchangeRateSchedule.stop();
    }

    return res.json({
      status: true,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const update = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const exchangeRate = await ApplicationExchangeRate.findOne({
      _id: {
        $ne: id,
      },
      baseCurrency: data.baseCurrency,
      currency: data.currency,
    });

    if (!exchangeRate) {
      await ApplicationExchangeRate.findByIdAndUpdate(id, data);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    await ApplicationExchangeRate.findByIdAndDelete(id);
    return res.json({
      status: true,
      msg: "Successfully deleted.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  fetch,
  fetchById,
  create,
  updateAutoRate,
  update,
  remove,
};
