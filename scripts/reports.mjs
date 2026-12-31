import {cpSync} from 'node:fs'
cpSync("reports","public/reports",{recursive:true})
