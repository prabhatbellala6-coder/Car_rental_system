require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Import Models
const Vehicle = require('./models/Vehicle');
const Order = require('./models/Order');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json()); // To parse JSON bodies

// Database Connection
mongoose.connect('mongodb://127.0.0.1:27017/aerorent')
    .then(() => {
        console.log("Connected to MongoDB successfully");
    })
    .catch(err => {
        console.error("MongoDB connection error:", err);
    });

// ==== ROUTES ====

// GET /api/vehicles - Fetch all fleet
app.get('/api/vehicles', async (req, res) => {
    try {
        const vehicles = await Vehicle.find();
        res.json(vehicles);
    } catch (err) {
        res.status(500).json({ error: "Server error while fetching vehicles" });
    }
});

// POST /api/vehicles - Add new vehicle (Admin)
app.post('/api/vehicles', async (req, res) => {
    try {
        const { name, type, pricePerDay } = req.body;
        const newVehicle = new Vehicle({ name, type, pricePerDay });
        await newVehicle.save();
        res.status(201).json(newVehicle);
    } catch (err) {
        res.status(500).json({ error: "Failed to add vehicle" });
    }
});

// DELETE /api/vehicles/:id - Remove vehicle
app.delete('/api/vehicles/:id', async (req, res) => {
    try {
        await Vehicle.findByIdAndDelete(req.params.id);
        res.json({ message: "Vehicle deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: "Failed to delete vehicle" });
    }
});

// GET /api/orders - Fetch all orders (Admin)
app.get('/api/orders', async (req, res) => {
    try {
        let query = {};
        const { startDate, endDate } = req.query;
        
        if (startDate || endDate) {
            query.orderedAt = {};
            if (startDate) {
                query.orderedAt.$gte = new Date(startDate);
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setUTCHours(23, 59, 59, 999);
                query.orderedAt.$lte = end;
            }
        }
        
        const orders = await Order.find(query).sort({ orderedAt: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch orders" });
    }
});

// POST /api/orders - Create a simple booking transaction
app.post('/api/orders', async (req, res) => {
    try {
        const { vehicleId, vehicleName, price, pickupDate, userEmail, userName, days } = req.body;
        const newOrder = new Order({ vehicleId, vehicleName, price, pickupDate, userEmail, userName, days });
        await newOrder.save();
        res.status(201).json({ message: "Booking successful!", order: newOrder });
    } catch (err) {
        res.status(500).json({ error: "Failed to book vehicle" });
    }
});

// GET /api/stats - Dashboard analytics
app.get('/api/stats', async (req, res) => {
    try {
        let query = {};
        const { startDate, endDate } = req.query;
        if (startDate || endDate) {
            query.orderedAt = {};
            if (startDate) query.orderedAt.$gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setUTCHours(23, 59, 59, 999);
                query.orderedAt.$lte = end;
            }
        }

        const ordersCount = await Order.countDocuments(query);
        
        // Aggregate total revenue from filtered orders
        const revenueAggregation = await Order.aggregate([
            { $match: query },
            { $group: { _id: null, totalRevenue: { $sum: "$price" } } }
        ]);
        
        const totalRevenue = revenueAggregation.length > 0 ? revenueAggregation[0].totalRevenue : 0;
        const activeVehicles = await Vehicle.countDocuments();

        res.json({
            ordersCount,
            totalRevenue,
            activeVehicles
        });
    } catch (err) {
        console.error("Stats Error:", err);
        res.status(500).json({ error: "Failed to fetch stats" });
    }
});



// Start Server
app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
});
