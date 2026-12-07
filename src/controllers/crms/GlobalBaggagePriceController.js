const GlobalBaggagePrice = require('../../models/GlobalBaggagePrice')

const fetch = async (req, res) => {
    const data = await GlobalBaggagePrice.find().sort({
        searchType: 1,
        cabinClassCode: 1
    });

    res.json(data)
}

const fetchById = async (req, res) => {
    const { id } = req.params
    const data = await GlobalBaggagePrice.findById(id)

    res.json(data)
}

const create = async (req, res) => {
    try {
        const data = req.body;
        const isExist = await GlobalBaggagePrice.find({ 
            cabinClassCode: data.cabinClassCode,
            searchType: data.searchType,
            currency: data.currency,
            userType: data.userType
        }).count()
        if (isExist) {
            res.json({
                status: false,
                msg: "The extra baggage price is already set."
            })
        } else {
            await GlobalBaggagePrice.create(data)
            res.json({
                status: true,
                msg: "Successfully created."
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
        const isExist = await GlobalBaggagePrice.find({ 
            _id: { $ne: id }, 
            cabinClassCode: data.cabinClassCode,
            searchType: data.searchType,
            currency: data.currency,
            userType: data.userType 
        }).count()
        if (isExist) {
            res.json({
                status: false,
                msg: "The extra baggage price is already set."
            })
        } else {
            await GlobalBaggagePrice.findByIdAndUpdate(id, data)
            res.json({
                status: true,
                msg: "Successfully updated"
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
        await GlobalBaggagePrice.findByIdAndDelete(id)
        res.json({
            status: true,
            msg: "Successfully deleted."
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
