const archiver = require("archiver")
const fs = require("fs");
const { exec } = require('child_process');
const moment = require("moment");
const jwt = require("jsonwebtoken");

const fetch = async (req, res) => {
    try {
        let files = [];
        fs.readdirSync('./backups/asset').forEach((file, idx) => {
            let status = fs.statSync(`./backups/asset/${file}`);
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
        });
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const backup = async (req, res) => {
    try {
        const assets = fs.readdirSync('./backups/asset');
        if (assets.length >= 5) {
            fs.unlinkSync(`./backups/asset/${assets[0]}`);
            doBackup(res);
        } else {
            doBackup(res);
        }
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        });
    }
}

const doBackup = async (res) => {
    const filename = moment().format("YYYY_MM_DD_HH_mm_ss") + ".zip";
    const command = `zip -r ./backups/asset/${filename} ./uploads`;

    exec(command, {maxBuffer: 1024 * 1024 * 1024 * 10}, (err, stdout, stderr) => {
        if (err) {
            return res.json({
                status: false,
                msg: err.message
            });
        } 
        return res.json({
            status: true,
            msg: 'Successfully backed up.'
        });
    });
}


const download = async (req, res) => {
    const { asset, token } = req.body;
    jwt.verify(token, "a1A!s2S@d3D#f4F$", async (err, user) => {
        if (err) {
            return res.end(`<h1 style="text-align: center; color: #FF4D49; margin-top: calc(50vh - 50px)">You cannot download any file.</h1>`);
        }
        if (user.role == "super_admin") {
            return res.download(`./backups/asset/${asset}`);
        } else {
            return res.end(`<h1 style="text-align: center; color: #FF4D49; margin-top: calc(50vh - 50px)">You cannot download any file.</h1>`);
        }
    });
}

const remove = async (req, res) => {
    try {
        const { asset } = req.params;
        fs.unlinkSync(`./backups/asset/${asset}`);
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
