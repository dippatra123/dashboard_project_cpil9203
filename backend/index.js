// backend/index.js
const express = require('express');
const cors = require('cors');
const db = require('./db');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 8040;

app.use(express.json());

// CORS configuration
app.use(cors({
    origin: ["http://localhost:3000", "http://172.16.80.135"],
    credentials: true
}));

app.use(cookieParser());

// Configuration
const JWT_SECRET = process.env.JWT_SECRET || 'my_super_secret_key_12345';
const COOKIE_NAME = 'auth_token';

// IMPORTANT: define production flag before using it
const isProd = process.env.NODE_ENV === 'production';

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: isProd,                     // true only when you serve over HTTPS (production)
    sameSite: isProd ? 'none' : 'lax',  // 'none' for cross-site in production, 'lax' for localhost dev
    path: '/',
};

// Auth middleware
function authMiddleware(req, res, next) {
    try {
        const token = req.cookies[COOKIE_NAME];
        if (!token) {
            return res.status(401).json({ message: 'Not authenticated' });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
}

// Check auth endpoint
app.get('/api/check-auth', authMiddleware, (req, res) => {
    try {
        console.log("Incoming cookies:", req.cookies);
        const token = req.cookies[COOKIE_NAME];
        if (!token) {
            return res.json({ authenticated: false });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        return res.json({
            authenticated: true,
            user: decoded
        });
    } catch (err) {
        console.error('auth error:', err.message);
        return res.json({ authenticated: false });
    }
});

// Database health check
app.get('/ping', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT 1 AS ok');
        res.json({ ok: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    const { user_name, password } = req.body;

    if (!user_name || !password) {
        return res.status(400).json({ message: 'All fields are required!' });
    }

    try {
        const [rows] = await db.query(
            'SELECT user_id, user_name, password, role FROM user_table WHERE user_name = ? AND password = ? LIMIT 1',
            [user_name, password]
        );

        if (!rows || rows.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const user = rows[0];
        const token = jwt.sign(
            {
                user_id: user.user_id,
                user_name: user.user_name,
                role: user.role,
            },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.cookie(COOKIE_NAME, token, {
            ...COOKIE_OPTIONS,
            maxAge: 60 * 60 * 1000,
        });

        return res.json({
            success: true,
            message: 'Login successful',
            user: {
                user_id: user.user_id,
                user_name: user.user_name,
                role: user.role,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
});

// Protected EMS data endpoint
app.get('/api/ems-dashboard/data', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM energy_reports ORDER BY reading_date ASC');
        res.json({
            success: true,
            count: rows.length,
            data: rows,
        });
    } catch (error) {
        console.error('Database query failed:', error.message);
        res.status(500).json({
            success: false,
            message: 'Database query error',
            error: error.message,
        });
    }
});

//get data meter wise
app.get("/api/get-data-meter-wise", authMiddleware, async (req, res) => {
    try {
        const { meter_no } = req.query;

        let query = 'SELECT * FROM energy_reports';
        let queryParams = [];

        if (meter_no) {
            query += ' WHERE meter_no = ?';
            queryParams.push(Number(meter_no));
        }

        query += ' ORDER BY reading_date DESC';

        const [rows] = await db.query(query, queryParams);

        if (meter_no) {
            return res.json({
                success: true,
                meter_no: Number(meter_no),
                count: rows.length,
                data: rows,
            });
        }

        const metersMap = {};
        for (const row of rows) {
            const meterKey = row.meter_no || "Unknown";

            if (!metersMap[meterKey]) {
                metersMap[meterKey] = {
                    meter_no: row.meter_no,
                    data: [],
                };
            }
            metersMap[meterKey].data.push(row);
        }

        const meters = Object.values(metersMap).map(meter => ({
            success: true,
            meter_no: meter.meter_no,
            count: meter.data.length,
            data: meter.data,
        }));

        return res.json({
            success: true,
            totalMeters: meters.length,
            meters
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch meter data",
            error: error.message,
        });
    }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
    res.clearCookie(COOKIE_NAME, COOKIE_OPTIONS);
    return res.json({ success: true, message: 'Logged out successfully' });
});

// Start server
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
