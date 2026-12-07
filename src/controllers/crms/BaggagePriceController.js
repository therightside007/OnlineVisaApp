const BaggagePrice = require('../../models/AgentBaggagePrice')

const fetch = async (req, res) => {
  const { group } = req.query
  const data = await BaggagePrice.find({ group }).sort({ 
    searchType: 1,
    cabinClassCode: 1
  })
  return res.json(data)
}

const fetchById = async (req, res) => {
  const { id } = req.params
  const data = await BaggagePrice.findById(id)
  res.json(data)
}

const create = async (req, res) => {
  try {
    const data = req.body
    const exist = await BaggagePrice.find({
      group: data.group,
      cabinClassCode: data.cabinClassCode,
      searchType: data.searchType,
      currency: data.currency,
      userType: data.userType
    }).count()

    if (exist) {
      return res.json({
        status: false,
        msg: 'The extra baggage price is already set.'
      })
    } else {
      await BaggagePrice.create(data)
      return res.json({
        status: true,
        msg: 'Successfully created.'
      })
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message
    })
  }
}

const update = async (req, res) => {
  try {
    const { id } = req.params
    const data = req.body
    const exist = await BaggagePrice.find({
      _id: { $ne: id },
      group: data.group,
      cabinClassCode: data.cabinClassCode,
      searchType: data.searchType,
      currency: data.currency,
      userType: data.userType
    }).count()

    if (exist) {
      return res.json({
        status: false,
        msg: 'The extra baggage price is already set.'
      })
    } else {
      await BaggagePrice.findByIdAndUpdate(id, data)

      return res.json({
        status: true,
        msg: 'Successfully updated.'
      })
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message
    })
  }
}

const remove = async (req, res) => {
  try {
    const { id } = req.params
    await BaggagePrice.findByIdAndDelete(id)

    return res.json({
      status: true,
      msg: 'Successfully deleted.'
    })
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message
    })
  }
}

module.exports = {
  fetch,
  fetchById,
  create,
  update,
  remove
}
