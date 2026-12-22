// A pose as a flat list of 162 numbers, and back. Written out by a small script in the order pose.js's base() names them (show.js checks that it still holds),
// because walking the names in a loop puts every number on the heap, twelve times a second.
export const COUNT = 162;
export function flat(P, a) {
	a[0] = P.yaw; a[1] = P.x; a[2] = P.y; a[3] = P.z; a[4] = P.lean; a[5] = P.side;
	a[6] = P.twist; a[7] = P.sy; a[8] = P.belly; a[9] = P.chest; a[10] = P.bow; a[11] = P.taper;
	a[12] = P.lump; a[13] = P.lumpAt; a[14] = P.eyeK; a[15] = P.roll; a[16] = P.slope; a[17] = P.pivot;
	a[18] = P.str; a[19] = P.strA; a[20] = P.stalk[0].fx; a[21] = P.stalk[0].fz; a[22] = P.stalk[0].len; a[23] = P.stalk[0].fat;
	a[24] = P.stalk[0].hang; a[25] = P.stalk[1].fx; a[26] = P.stalk[1].fz; a[27] = P.stalk[1].len; a[28] = P.stalk[1].fat; a[29] = P.stalk[1].hang;
	a[30] = P.stalk[2].fx; a[31] = P.stalk[2].fz; a[32] = P.stalk[2].len; a[33] = P.stalk[2].fat; a[34] = P.stalk[2].hang; a[35] = P.eye[0].yaw;
	a[36] = P.eye[0].pitch; a[37] = P.eye[0].cy; a[38] = P.eye[0].cp; a[39] = P.eye[0].cr; a[40] = P.eye[0].up; a[41] = P.eye[0].lo;
	a[42] = P.eye[0].tilt; a[43] = P.eye[0].s; a[44] = P.eye[0].size; a[45] = P.eye[0].pupil; a[46] = P.eye[0].ball; a[47] = P.eye[1].yaw;
	a[48] = P.eye[1].pitch; a[49] = P.eye[1].cy; a[50] = P.eye[1].cp; a[51] = P.eye[1].cr; a[52] = P.eye[1].up; a[53] = P.eye[1].lo;
	a[54] = P.eye[1].tilt; a[55] = P.eye[1].s; a[56] = P.eye[1].size; a[57] = P.eye[1].pupil; a[58] = P.eye[1].ball; a[59] = P.eye[2].yaw;
	a[60] = P.eye[2].pitch; a[61] = P.eye[2].cy; a[62] = P.eye[2].cp; a[63] = P.eye[2].cr; a[64] = P.eye[2].up; a[65] = P.eye[2].lo;
	a[66] = P.eye[2].tilt; a[67] = P.eye[2].s; a[68] = P.eye[2].size; a[69] = P.eye[2].pupil; a[70] = P.eye[2].ball; a[71] = P.arm[0].p[0];
	a[72] = P.arm[0].p[1]; a[73] = P.arm[0].p[2]; a[74] = P.arm[0].q[0]; a[75] = P.arm[0].q[1]; a[76] = P.arm[0].q[2]; a[77] = P.arm[0].q[3];
	a[78] = P.arm[0].raise; a[79] = P.arm[0].out; a[80] = P.arm[0].h0; a[81] = P.arm[0].h1; a[82] = P.arm[0].wr; a[83] = P.arm[0].fat;
	a[84] = P.arm[0].hug; a[85] = P.arm[0].az; a[86] = P.arm[0].pin; a[87] = P.arm[0].w[0]; a[88] = P.arm[0].w[1]; a[89] = P.arm[0].w[2];
	a[90] = P.arm[0].wq[0]; a[91] = P.arm[0].wq[1]; a[92] = P.arm[0].wq[2]; a[93] = P.arm[0].wq[3]; a[94] = P.arm[1].p[0]; a[95] = P.arm[1].p[1];
	a[96] = P.arm[1].p[2]; a[97] = P.arm[1].q[0]; a[98] = P.arm[1].q[1]; a[99] = P.arm[1].q[2]; a[100] = P.arm[1].q[3]; a[101] = P.arm[1].raise;
	a[102] = P.arm[1].out; a[103] = P.arm[1].h0; a[104] = P.arm[1].h1; a[105] = P.arm[1].wr; a[106] = P.arm[1].fat; a[107] = P.arm[1].hug;
	a[108] = P.arm[1].az; a[109] = P.arm[1].pin; a[110] = P.arm[1].w[0]; a[111] = P.arm[1].w[1]; a[112] = P.arm[1].w[2]; a[113] = P.arm[1].wq[0];
	a[114] = P.arm[1].wq[1]; a[115] = P.arm[1].wq[2]; a[116] = P.arm[1].wq[3]; a[117] = P.fingers[0][0]; a[118] = P.fingers[0][1]; a[119] = P.fingers[0][2];
	a[120] = P.fingers[1][0]; a[121] = P.fingers[1][1]; a[122] = P.fingers[1][2]; a[123] = P.spread[0]; a[124] = P.spread[1]; a[125] = P.curl;
	a[126] = P.wag; a[127] = P.tailUp; a[128] = P.tailWave; a[129] = P.stiff; a[130] = P.tailLen; a[131] = P.tongue.up;
	a[132] = P.tongue.curl; a[133] = P.tongue.side; a[134] = P.tongue.len; a[135] = P.tongue.fat; a[136] = P.tongue.ws; a[137] = P.tongue.wc;
	a[138] = P.mouth.top[0]; a[139] = P.mouth.top[1]; a[140] = P.mouth.top[2]; a[141] = P.mouth.top[3]; a[142] = P.mouth.top[4]; a[143] = P.mouth.top[5];
	a[144] = P.mouth.top[6]; a[145] = P.mouth.bot[0]; a[146] = P.mouth.bot[1]; a[147] = P.mouth.bot[2]; a[148] = P.mouth.bot[3]; a[149] = P.mouth.bot[4];
	a[150] = P.mouth.bot[5]; a[151] = P.mouth.bot[6]; a[152] = P.mouth.xl; a[153] = P.mouth.xr; a[154] = P.mouth.zt; a[155] = P.mouth.zb;
	a[156] = P.tooth[0].z; a[157] = P.tooth[0].rx; a[158] = P.tooth[0].rz; a[159] = P.tooth[1].z; a[160] = P.tooth[1].rx; a[161] = P.tooth[1].rz;
	return a;
}
export function fill(P, a) {
	P.yaw = a[0]; P.x = a[1]; P.y = a[2]; P.z = a[3]; P.lean = a[4]; P.side = a[5];
	P.twist = a[6]; P.sy = a[7]; P.belly = a[8]; P.chest = a[9]; P.bow = a[10]; P.taper = a[11];
	P.lump = a[12]; P.lumpAt = a[13]; P.eyeK = a[14]; P.roll = a[15]; P.slope = a[16]; P.pivot = a[17];
	P.str = a[18]; P.strA = a[19]; P.stalk[0].fx = a[20]; P.stalk[0].fz = a[21]; P.stalk[0].len = a[22]; P.stalk[0].fat = a[23];
	P.stalk[0].hang = a[24]; P.stalk[1].fx = a[25]; P.stalk[1].fz = a[26]; P.stalk[1].len = a[27]; P.stalk[1].fat = a[28]; P.stalk[1].hang = a[29];
	P.stalk[2].fx = a[30]; P.stalk[2].fz = a[31]; P.stalk[2].len = a[32]; P.stalk[2].fat = a[33]; P.stalk[2].hang = a[34]; P.eye[0].yaw = a[35];
	P.eye[0].pitch = a[36]; P.eye[0].cy = a[37]; P.eye[0].cp = a[38]; P.eye[0].cr = a[39]; P.eye[0].up = a[40]; P.eye[0].lo = a[41];
	P.eye[0].tilt = a[42]; P.eye[0].s = a[43]; P.eye[0].size = a[44]; P.eye[0].pupil = a[45]; P.eye[0].ball = a[46]; P.eye[1].yaw = a[47];
	P.eye[1].pitch = a[48]; P.eye[1].cy = a[49]; P.eye[1].cp = a[50]; P.eye[1].cr = a[51]; P.eye[1].up = a[52]; P.eye[1].lo = a[53];
	P.eye[1].tilt = a[54]; P.eye[1].s = a[55]; P.eye[1].size = a[56]; P.eye[1].pupil = a[57]; P.eye[1].ball = a[58]; P.eye[2].yaw = a[59];
	P.eye[2].pitch = a[60]; P.eye[2].cy = a[61]; P.eye[2].cp = a[62]; P.eye[2].cr = a[63]; P.eye[2].up = a[64]; P.eye[2].lo = a[65];
	P.eye[2].tilt = a[66]; P.eye[2].s = a[67]; P.eye[2].size = a[68]; P.eye[2].pupil = a[69]; P.eye[2].ball = a[70]; P.arm[0].p[0] = a[71];
	P.arm[0].p[1] = a[72]; P.arm[0].p[2] = a[73]; P.arm[0].q[0] = a[74]; P.arm[0].q[1] = a[75]; P.arm[0].q[2] = a[76]; P.arm[0].q[3] = a[77];
	P.arm[0].raise = a[78]; P.arm[0].out = a[79]; P.arm[0].h0 = a[80]; P.arm[0].h1 = a[81]; P.arm[0].wr = a[82]; P.arm[0].fat = a[83];
	P.arm[0].hug = a[84]; P.arm[0].az = a[85]; P.arm[0].pin = a[86]; P.arm[0].w[0] = a[87]; P.arm[0].w[1] = a[88]; P.arm[0].w[2] = a[89];
	P.arm[0].wq[0] = a[90]; P.arm[0].wq[1] = a[91]; P.arm[0].wq[2] = a[92]; P.arm[0].wq[3] = a[93]; P.arm[1].p[0] = a[94]; P.arm[1].p[1] = a[95];
	P.arm[1].p[2] = a[96]; P.arm[1].q[0] = a[97]; P.arm[1].q[1] = a[98]; P.arm[1].q[2] = a[99]; P.arm[1].q[3] = a[100]; P.arm[1].raise = a[101];
	P.arm[1].out = a[102]; P.arm[1].h0 = a[103]; P.arm[1].h1 = a[104]; P.arm[1].wr = a[105]; P.arm[1].fat = a[106]; P.arm[1].hug = a[107];
	P.arm[1].az = a[108]; P.arm[1].pin = a[109]; P.arm[1].w[0] = a[110]; P.arm[1].w[1] = a[111]; P.arm[1].w[2] = a[112]; P.arm[1].wq[0] = a[113];
	P.arm[1].wq[1] = a[114]; P.arm[1].wq[2] = a[115]; P.arm[1].wq[3] = a[116]; P.fingers[0][0] = a[117]; P.fingers[0][1] = a[118]; P.fingers[0][2] = a[119];
	P.fingers[1][0] = a[120]; P.fingers[1][1] = a[121]; P.fingers[1][2] = a[122]; P.spread[0] = a[123]; P.spread[1] = a[124]; P.curl = a[125];
	P.wag = a[126]; P.tailUp = a[127]; P.tailWave = a[128]; P.stiff = a[129]; P.tailLen = a[130]; P.tongue.up = a[131];
	P.tongue.curl = a[132]; P.tongue.side = a[133]; P.tongue.len = a[134]; P.tongue.fat = a[135]; P.tongue.ws = a[136]; P.tongue.wc = a[137];
	P.mouth.top[0] = a[138]; P.mouth.top[1] = a[139]; P.mouth.top[2] = a[140]; P.mouth.top[3] = a[141]; P.mouth.top[4] = a[142]; P.mouth.top[5] = a[143];
	P.mouth.top[6] = a[144]; P.mouth.bot[0] = a[145]; P.mouth.bot[1] = a[146]; P.mouth.bot[2] = a[147]; P.mouth.bot[3] = a[148]; P.mouth.bot[4] = a[149];
	P.mouth.bot[5] = a[150]; P.mouth.bot[6] = a[151]; P.mouth.xl = a[152]; P.mouth.xr = a[153]; P.mouth.zt = a[154]; P.mouth.zb = a[155];
	P.tooth[0].z = a[156]; P.tooth[0].rx = a[157]; P.tooth[0].rz = a[158]; P.tooth[1].z = a[159]; P.tooth[1].rx = a[160]; P.tooth[1].rz = a[161];
	return P;
}
