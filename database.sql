-- RIVER Property Agency Database Schema
-- MySQL InnoDB - Asaba Property Rental Management System
-- Zero online payments | Direct landlord visibility | Anti-fraud design

CREATE DATABASE IF NOT EXISTS river_property_db;
USE river_property_db;

-- ============ USERS TABLE ============
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email_address VARCHAR(80) UNIQUE NOT NULL,
  phone_number VARCHAR(15) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  user_role ENUM('client', 'landlord', 'admin') NOT NULL DEFAULT 'client',
  government_id VARCHAR(50) UNIQUE,
  date_of_birth DATE,
  state_of_origin VARCHAR(50),
  nationality VARCHAR(50),
  profile_image VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email_address),
  INDEX idx_user_role (user_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============ PROPERTIES TABLE ============
CREATE TABLE IF NOT EXISTS properties (
  property_id INT AUTO_INCREMENT PRIMARY KEY,
  landlord_id INT NOT NULL,
  property_type VARCHAR(50) NOT NULL,
  rental_cost DECIMAL(10, 2) NOT NULL,
  physical_address TEXT NOT NULL,
  location_zone VARCHAR(50) NOT NULL,
  bedrooms INT,
  bathrooms INT,
  description TEXT,
  image_url VARCHAR(255),
  is_available TINYINT(1) DEFAULT 1,
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (landlord_id) REFERENCES users(user_id) ON DELETE CASCADE,
  INDEX idx_landlord (landlord_id),
  INDEX idx_zone (location_zone),
  INDEX idx_available (is_available),
  INDEX idx_property_type (property_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============ RANDOM ADS TABLE ============
CREATE TABLE IF NOT EXISTS random_ads (
  ad_id INT AUTO_INCREMENT PRIMARY KEY,
  submitter_name VARCHAR(100) NOT NULL,
  submitter_phone VARCHAR(15) NOT NULL,
  submitter_email VARCHAR(80),
  property_type VARCHAR(50) NOT NULL,
  rental_cost DECIMAL(10, 2) NOT NULL,
  physical_address TEXT NOT NULL,
  location_zone VARCHAR(50) NOT NULL,
  bedrooms INT,
  bathrooms INT,
  description TEXT,
  image_url VARCHAR(255),
  is_available TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_zone (location_zone),
  INDEX idx_available (is_available),
  INDEX idx_property_type (property_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============ INQUIRIES TABLE ============
CREATE TABLE IF NOT EXISTS inquiries (
  inquiry_id INT AUTO_INCREMENT PRIMARY KEY,
  property_id INT,
  client_id INT,
  inquiry_type ENUM('property', 'random_ad') NOT NULL,
  message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES users(user_id) ON DELETE SET NULL,
  INDEX idx_property (property_id),
  INDEX idx_client (client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
