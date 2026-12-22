
const mysql = require('mysql2/promise');
require('dotenv').config();

const db = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ocop_database_hoan_chinh',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    connectTimeout: 10000
});

// Hàm kiểm tra kết nối database
async function testConnection() {
    let connection;

    try {
        connection = await db.getConnection();

        const [rows] = await connection.query(
            'SELECT DATABASE() AS databaseName'
        );

        console.log('KẾT NỐI DATABASE THÀNH CÔNG!');
        console.log('Database:', rows[0].databaseName);

        return true;
    } catch (error) {
        console.error('KẾT NỐI DATABASE THẤT BẠI!');
        console.error('Mã lỗi:', error.code);
        console.error('Chi tiết:', error.message);

        return false;
    } finally {
        if (connection) connection.release();
    }
}

db.testConnection = testConnection;

module.exports = db;
