import crypto from 'crypto';

/**
 * Generate official ZEGOCLOUD Token04 (AES-CBC) for Zego Express Web & ZegoUIKitPrebuilt
 *
 * @param {number} appId - Zego App ID
 * @param {string} serverSecret - Zego Server Secret from Zego Console (32 bytes)
 * @param {string} userId - Unique User ID string
 * @param {number} [effectiveTimeInSeconds=3600] - Token validity in seconds (default 3600s)
 * @param {string} [payload=""] - Optional custom payload string (default empty string)
 * @returns {string} Zego Token04 string starting with "04"
 */
export function generateZegoToken(appId, serverSecret, userId, effectiveTimeInSeconds = 3600, payload = '') {
    if (!appId || !serverSecret || !userId) {
        throw new Error('appId, serverSecret, and userId are required to generate Zego Token');
    }

    const numericAppId = Number(appId);
    const strUserId = String(userId);
    const ctime = Math.floor(Date.now() / 1000);
    const expire = ctime + effectiveTimeInSeconds;

    // Generate random signed-32-bit int nonce
    const nonceInt = Math.floor(Math.random() * 2147483647);

    const tokenInfo = {
        app_id: numericAppId,
        user_id: strUserId,
        nonce: nonceInt,
        ctime: ctime,
        expire: expire,
        payload: payload || ''
    };

    const plainText = JSON.stringify(tokenInfo);

    // Determine AES-CBC algorithm from secret length (Zego secrets are 32 bytes -> aes-256-cbc)
    let keyBuffer = Buffer.from(serverSecret, 'utf8');
    if (![16, 24, 32].includes(keyBuffer.length)) {
        keyBuffer = crypto.createHash('sha256').update(serverSecret).digest();
    }
    const algorithm =
        keyBuffer.length === 16 ? 'aes-128-cbc' :
        keyBuffer.length === 24 ? 'aes-192-cbc' :
        'aes-256-cbc';

    // Official Zego Token04 uses a 16-byte random IV with AES-CBC (PKCS7 padding)
    const ivChars = '0123456789abcdefghijklmnopqrstuvwxyz';
    let ivStr = '';
    for (let i = 0; i < 16; i++) {
        ivStr += ivChars[crypto.randomInt(0, ivChars.length)];
    }
    const iv = Buffer.from(ivStr, 'utf8');

    const cipher = crypto.createCipheriv(algorithm, keyBuffer, iv);
    cipher.setAutoPadding(true);
    const encryptBuf = Buffer.concat([
        cipher.update(plainText, 'utf8'),
        cipher.final()
    ]);

    // Binary packing format for Zego Token04:
    // 1. Expire timestamp (8 bytes, BigEndian int64)
    const b1 = Buffer.alloc(8);
    b1.writeBigInt64BE(BigInt(expire), 0);

    // 2. IV Length (2 bytes, BigEndian uint16)
    const b2 = Buffer.alloc(2);
    b2.writeUInt16BE(iv.length, 0);

    // 3. Encrypted Buffer Length (2 bytes, BigEndian uint16)
    const b3 = Buffer.alloc(2);
    b3.writeUInt16BE(encryptBuf.length, 0);

    // Combine: b1 + b2 + iv + b3 + encryptBuf
    const binaryToken = Buffer.concat([b1, b2, iv, b3, encryptBuf]);

    return '04' + binaryToken.toString('base64');
}
