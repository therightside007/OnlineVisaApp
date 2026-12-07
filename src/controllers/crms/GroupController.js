const Group = require('../../models/Group')

const fetch = async (req, res) => {
  const data = await Group.find().sort({ name: 1 })
  res.json(data)
}

const fetchById = async (req, res) => {
  const { id } = req.params
  const data = await Group.findById(id)
  res.json(data)
}

const create = async (req, res) => {
  try {
    const data = req.body
    await Group.create(data)
    res.json({
      status: true,
      msg: 'Successfully created.'
    })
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
    console.log("group update status", data, data.status);
    await Group.findByIdAndUpdate(id, data)
    res.json({
      status: true,
      msg: 'Successfully updated.'
    })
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
    await Group.findByIdAndDelete(id)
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
