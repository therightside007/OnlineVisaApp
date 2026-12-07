const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const UserModel = require("../models/User");
const TravelTypeModel = require("../models/TravelType");
const CountryModel = require("../models/Country");
const countries = require("./seedCountries.json");

const connect = (dbUrl) => {
  try {
    mongoose.connect(dbUrl, {
      logger: process.env.NODE_ENV === "development",
      serverSelectionTimeoutMS: 5000,
      // timezone: process.env.TZ,
      dbName: "IranVisa",
    });
    mongoose.connection.on("connected", () => {
      console.log(`Database was connected successfully! ===>: ${dbUrl}`);
    });
  } catch (err) {
    console.log(err.message);
  }
};

const seedDB = async () => {
  let userCnts = await UserModel.countDocuments();
  if (userCnts < 1) {
    let salt = bcrypt.genSaltSync(10);
    let seedUsers = [
      {
        firstName: "John",
        lastName: "Doe",
        email: "superadmin@gmail.com",
        password: bcrypt.hashSync("admin123!@#", salt),
        plainPassword: "admin123!@#",
        status: true,
        role: "super_admin",
      },
    ];
    await UserModel.insertMany(seedUsers);
  }

  let travelTypeCnts = await TravelTypeModel.countDocuments();
  if (travelTypeCnts < 1) {
    let seedTravelTypes = [
      {
        name: "Ordinary Passport",
      },
      {
        name: "Travel Document",
      },
      {
        name: "Travel Certificate",
      },
      {
        name: "Diplomatic Passport",
      },
      {
        name: "Service Passport",
      },
    ];
    await TravelTypeModel.insertMany(seedTravelTypes);
  }

  let countryCnts = await CountryModel.countDocuments();
  if (countryCnts < 1) {
    await CountryModel.insertMany(countries);
  }
};

module.exports = {
  connect,
  seedDB,
};
