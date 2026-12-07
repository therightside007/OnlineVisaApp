const Margin = require('../../models/AgentFlightMargin')

const fetch = async (req, res) => {
  const { group } = req.query
  const data = await Margin.find({ group }).sort({ searchType: 1, cabinClassCode: 1 })
  res.json(data)
}

const fetchById = async (req, res) => {
  const { id } = req.params
  const data = await Margin.findById(id)
  res.json(data)
}

const create = async (req, res) => {
  try {
    const data = req.body
    const exist = await Margin.find({
      group: data.group,
      cabinClassCode: data.cabinClassCode,
      searchType: data.searchType,
      currency: data.currency,
      userType: data.userType
    }).count()

    if (exist) {
      res.json({
        status: false,
        msg: 'The margin is already set.'
      })
    } else {
      await Margin.create(data)
      res.json({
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
    const exist = await Margin.find({
      _id: { $ne: id },
      group: data.group,
      cabinClassCode: data.cabinClassCode,
      searchType: data.searchType,
      currency: data.currency,
      userType: data.userType
    }).count()

    if (exist) {
      res.json({
        status: false,
        msg: 'The margin is already set.'
      })
    } else {
      await Margin.findByIdAndUpdate(id, data)

      res.json({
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
    await Margin.findByIdAndDelete(id)

    res.json({
      status: true,
      msg: 'Successfully deleted.'
    })
  } catch (err) {
    res.json({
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
