const User = require('../../models/User')
const Application = require('../../models/Application')

const getAnalyticsByAgent = async (req, res) => {
    const result = await Application.aggregate([{
        $lookup: {
            from: "users",
            localField: "agent",
            foreignField: "_id",
            as: "agentDetail"
        }
    }, {
        $match: {
            by: "agent"
        }
    }, {
        $group: {
            _id: "$agent",
            agent: {
                $first: {
                    $first: "$agentDetail"
                }
            },
            total: {
                $count: {}
            }
        }
    }])
   
    res.json(result);
}

const getAnalyticsByStaff = async (req, res) => {
    const result = await Application.aggregate([{
        $lookup: {
            from: "users",
            localField: "staff",
            foreignField: "_id",
            as: 'staffDetail'
        }, 
    }, {
        $match: {
            staff: { $ne: undefined }
        }
    }, {
        $group: {
            _id: "$staff",
            staff: {
                $first: {
                    $first: "$staffDetail"
                }
            },
            total: {
                $count: {}
            },
            averageTime: {
                $avg: {
                    $dateDiff: {
                        startDate: "$assignedAt",
                        endDate: "$processedAt",
                        unit: "second"
                    }
                }
            }
        }
    }]);

    return res.json(result);

}

module.exports = {
    getAnalyticsByAgent,
    getAnalyticsByStaff
}