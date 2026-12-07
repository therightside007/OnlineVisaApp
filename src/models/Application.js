const mongoose = require("mongoose");

const ApplicationSchema = mongoose.Schema({
    orderNumber: {
        type: String
    },
    email: {
        type: String
    },
    phone: {
        type: String
    },
    mission: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mission',
        required: false
    },
    amount: {
        type: Number
    },
    currency: {
        type: String
    },
    isPaid: {
        type: Boolean,
        default: false
    }, 
    isArchived: {
        type: Boolean,
        default: false
    },
    persons: [{
        firstName: {
            type: String,
        }, 
        lastName: {
            type: String,
        },
        fatherName: {
            type: String
        },
        birthday: {
            type: Date
        }, 
        nationality: {
            type: String,
            required: true
        },
        prevNationality: {
            type: String
        },
        passportIssuer: {
            type: String
        },
        occupation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Occupation'
        },
        visaType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'VisaType',
            required: true
        },
        travelType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'TravelType'
        },
        passportNumber: {
            type: String
        },
        isVisited: {
            type: Boolean,
            default: false
        },
        issuedDate: {
            type: Date
        },
        expireDate: {
            type: Date
        },
        personalPhoto: {
            type: String,
            required: true
        },
        passportPhoto: {
            type: String,
            required: true
        },
        residentialPermit: {
            type: String
        },
        extendedPassportSticker: {
            type: String
        },
        note: {
            type: String
        },
        isProcessed: {
            type: Boolean,
            default: false
        }
    }],
    pdf: {
        type: String
    },
    status: {
        type: Number,
        /**
         * 1 - approved // disabled
         * 2 - declined // editable
         * 3 - pending // editable
         * 4 - received // editable
         * 5 - assigned // editable
         * 6 - processed // editable
         * 7 - cancelling // disabled
         * 8 - cancelled // disabled
         * */
        default: 3
    },
    noteByUser: {
        type: String
    },
    noteByStaff: {
        type: String
    },
    noteByAdmin: {
        type: String
    },
    noteByAdminToStaff: {
        type: String
    },
    attaches: [{
        file: {
            type: String
        },
        createdAt: {
            type: Date,
            default: Date.now()
        }   
    }],
    additionalDocuments: [{
        file: {
            type: String
        },
        createdAt: {
            type: Date,
            default: Date.now()
        }
    }],
    isDirty: {
        type: Boolean,
        default: false
    },
    by: {
        type: String,
        enum: ['global', 'agent'],
        default: 'global'
    },
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    staff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    prevStaff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    isReadByTreatment: {
        type: Boolean,
        default: false
    },
    isReadByAgent: {
        type: Boolean,
        default: true
    },
    archivedBySuperAdmin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    archivedByAdmin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    archivedByTreatment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    archivedByStaff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    archivedByAgent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    assignedAt: {
        type: Date
    },
    processedAt: {
        type: Date
    },
    cancellingReadUser: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    cancelledReadUser: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedNote: {
        type: String
    },
    confirmDate: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

const Application = mongoose.model("Application", ApplicationSchema);

module.exports = Application;
