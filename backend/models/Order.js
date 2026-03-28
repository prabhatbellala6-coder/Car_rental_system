const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    vehicleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vehicle',
        required: true
    },
    vehicleName: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    pickupDate: {
        type: Date,
        required: true
    },
    userEmail: {
        type: String,
        required: true
    },
    userName: {
        type: String,
        default: 'Unknown'
    },
    days: {
        type: Number,
        default: 1
    },
    orderedAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Order', orderSchema);
