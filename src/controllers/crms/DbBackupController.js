const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const moment = require('moment');
const jwt = require("jsonwebtoken");

const fetch = async (req, res) => {
    try {
        let files = [];
        fs.readdirSync('./backups/db').forEach((file, idx) => {
            let status = fs.statSync(`./backups/db/${file}`);
            files.push({
                id: idx,
                name: file,
                size: (status.size / 1048576).toFixed(4),
                createdAt: moment(status.birthtime).format("DD/MM/YYYY HH:mm:ss")
            });
        });
        return res.json({
            status: true,
            files: files
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const backup = async (req, res) => {
    try {
        const files = fs.readdirSync('./backups/db');
        if (files.length >= 10) {
            fs.unlinkSync(`./backups/db/${files[0]}`);
            doBackup(res);
        } else {
            doBackup(res);
        }
    } catch (e) {
        res.json({
            status: false,
            msg: e.message
        });
    }
}

const doBackup = async (res) => {
    const filename = moment().format("YYYY_MM_DD_HH_mm_ss") + ".gz";
    const command = `mongodump --db=visa_booking --archive=backups/db/${filename} --gzip`;
    exec(command, (err, stdout, stderr) => {
        if (err) {
            return res.json({
                status: false,
                msg: err.message
            });
        }
        return res.json({
            status: true,
            msg: 'Successfully backed up.',
            result: stdout
        });
    });
}

const download = async (req, res) => {
    const { file, token } = req.body;
    jwt.verify(token, "a1A!s2S@d3D#f4F$", async (err, user) => {
        if (err) {
            return res.end(`<h1 style="text-align: center; color: #FF4D49; margin-top: calc(50vh - 50px)">You cannot download any file.</h1>`);
        }
        if (user.role == "super_admin") {
            return res.download(`./backups/db/${file}`);
        } else {
            return res.end(`<h1 style="text-align: center; color: #FF4D49; margin-top: calc(50vh - 50px)">You cannot download any file.</h1>`);
        }
    });
}

const remove = async (req, res) => {
    try {
        const { file } = req.params;
        fs.unlinkSync(`./backups/db/${file}`);
        res.json({
            status: true,
            msg: "Successfully deleted."
        });
    } catch (err) {
        res.json({
            status: false,
            msg: err.message
        });
    }
}

module.exports = {
    fetch,
    backup,
    download,
    remove
}