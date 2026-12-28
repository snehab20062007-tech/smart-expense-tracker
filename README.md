# Smart Expense Tracker (Full-Stack + AI Anomaly Analytics)

A full-stack personal finance web application built with **React**, **Node.js / Express**, and **PostgreSQL**, featuring automated statistical outlier detection (Interquartile Range / IQR) and CSV reporting.

## Features
- **Full-Stack Persistence:** REST API built with Express and `node-postgres` connected to PostgreSQL 17.
- **AI Spending Anomaly Detection:** Automatically computes Q1, Q3, and IQR thresholds to flag unusually large expenses.
- **Budget & Category Tracking:** Real-time monthly budget progress bar, savings rate calculation, and category breakdown.
- **Search, Filter & Export:** Filter transactions by type, search by title/category, and export records to CSV.

## Tech Stack
- **Frontend:** React, Vite, JavaScript (ES6+)
- **Backend:** Node.js, Express, `pg` (PostgreSQL driver)
- **Database:** PostgreSQL 17
