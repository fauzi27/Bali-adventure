package com.sz.kelilingbali.tv

import android.content.Context
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

data class BaliPlace(
    val id: String,
    val name: String,
    val shortName: String,
    val cat: String,
    val desc: String,
    val x: Float,
    val y: Float,
    val z: Float,
    val ax: Float,
    val az: Float,
    val yaw: Float
)

data class BaliRoad(
    val kind: String,
    val zone: String,
    val name: String,
    val yellowBridge: Boolean,
    val pts: FloatArray // packed x, y, z
)

data class BaliLake(
    val name: String,
    val x: Float,
    val z: Float,
    val r: Float,
    val y: Float
)

data class BaliFerry(
    val from: String,
    val to: String,
    val label: String,
    val pts: FloatArray // packed x, z
)

data class IslandLabel(
    val name: String,
    val x: Float,
    val z: Float
)

data class YellowBridgeData(
    val ax: Float,
    val az: Float,
    val bx: Float,
    val bz: Float,
    val y: Float
)

data class RunwayData(
    val x: Float,
    val z: Float,
    val hx: Float,
    val hz: Float,
    val y: Float
)

class BaliData(
    val x0: Float,
    val z0: Float,
    val x1: Float,
    val z1: Float,
    val gx: Int,
    val gz: Int,
    val heights: FloatArray,
    val mats: ByteArray,
    val runway: RunwayData,
    val yellowBridge: YellowBridgeData,
    val lakes: List<BaliLake>,
    val labels: List<IslandLabel>,
    val ferries: List<BaliFerry>,
    val places: List<BaliPlace>,
    val roads: List<BaliRoad>
) {
    private val placeById = places.associateBy { it.id }

    fun getPlace(id: String?): BaliPlace = (id?.let { placeById[it] }) ?: places.first()

    /** Interpolasi bilinear tinggi medan Bali & Nusa dari grid ringkas 128x96 */
    fun terrainAt(x: Float, z: Float): Float {
        val fx = ((x - x0) / (x1 - x0)) * (gx - 1)
        val fz = ((z - z0) / (z1 - z0)) * (gz - 1)
        val ix = floor(fx).toInt().coerceIn(0, gx - 2)
        val iz = floor(fz).toInt().coerceIn(0, gz - 2)
        val tx = (fx - ix).coerceIn(0f, 1f)
        val tz = (fz - iz).coerceIn(0f, 1f)
        val a = heights[iz * gx + ix]
        val b = heights[iz * gx + ix + 1]
        val c = heights[(iz + 1) * gx + ix]
        val d = heights[(iz + 1) * gx + ix + 1]
        val top = a + (b - a) * tx
        val bot = c + (d - c) * tx
        return top + (bot - top) * tz
    }

    /** Cek apakah posisi berada di atas dek Jembatan Kuning (Lembongan <-> Ceningan) */
    fun bridgeHeightAt(x: Float, z: Float): Float? {
        val dx = yellowBridge.bx - yellowBridge.ax
        val dz = yellowBridge.bz - yellowBridge.az
        val len2 = dx * dx + dz * dz
        if (len2 < 1f) return null
        val t = (((x - yellowBridge.ax) * dx + (z - yellowBridge.az) * dz) / len2)
        if (t < -0.08f || t > 1.08f) return null
        val px = yellowBridge.ax + dx * t.coerceIn(0f, 1f)
        val pz = yellowBridge.az + dz * t.coerceIn(0f, 1f)
        val dist = hypot(x - px, z - pz)
        if (dist > 8.5f) return null
        val edgeRamp = if (t < 0.12f) (t / 0.12f).coerceIn(0f, 1f)
        else if (t > 0.88f) ((1f - t) / 0.12f).coerceIn(0f, 1f)
        else 1f
        val landY = max(0.5f, terrainAt(x, z))
        return landY + (yellowBridge.y - landY) * edgeRamp
    }

    /** Ketinggian pijakan aman (tanah, landasan, jembatan, atau danau) */
    fun groundAt(x: Float, z: Float): Float {
        bridgeHeightAt(x, z)?.let { return it }
        if (abs(x - runway.x) <= runway.hx && abs(z - runway.z) <= runway.hz) {
            return runway.y + 0.15f
        }
        return terrainAt(x, z)
    }

    fun isWaterAt(x: Float, z: Float): Boolean {
        if (bridgeHeightAt(x, z) != null) return false
        return terrainAt(x, z) < -0.35f
    }

    fun findNearestPlace(x: Float, z: Float, maxDist: Float = Float.MAX_VALUE): BaliPlace? {
        var best: BaliPlace? = null
        var bestD = maxDist
        for (p in places) {
            val d = hypot(p.x - x, p.z - z)
            if (d < bestD) {
                bestD = d
                best = p
            }
        }
        return best
    }

    fun filterPlaces(cat: String): List<BaliPlace> {
        if (cat == "all") return places
        return places.filter { it.cat == cat }
    }

    fun gridMatAt(x: Float, z: Float): Int {
        val ix = (((x - x0) / (x1 - x0)) * (gx - 1)).toInt().coerceIn(0, gx - 1)
        val iz = (((z - z0) / (z1 - z0)) * (gz - 1)).toInt().coerceIn(0, gz - 1)
        return mats[iz * gx + ix].toInt() and 0xFF
    }

    companion object {
        fun loadFromAssets(context: Context): BaliData {
            val raw = context.assets.open("bali_map.json").bufferedReader().use { it.readText() }
            val root = JSONObject(raw)
            val bounds = root.getJSONObject("bounds")
            val grid = root.getJSONObject("grid")
            val gx = grid.getInt("gx")
            val gz = grid.getInt("gz")
            val hArr = grid.getJSONArray("heights")
            val mArr = grid.getJSONArray("mats")
            val heights = FloatArray(hArr.length()) { hArr.getDouble(it).toFloat() }
            val mats = ByteArray(mArr.length()) { mArr.getInt(it).toByte() }

            val rw = root.getJSONObject("runway")
            val runway = RunwayData(
                x = rw.getDouble("x").toFloat(),
                z = rw.getDouble("z").toFloat(),
                hx = rw.getDouble("hx").toFloat(),
                hz = rw.getDouble("hz").toFloat(),
                y = rw.getDouble("y").toFloat()
            )

            val yb = root.getJSONObject("yellowBridge")
            val yellowBridge = YellowBridgeData(
                ax = yb.getDouble("ax").toFloat(),
                az = yb.getDouble("az").toFloat(),
                bx = yb.getDouble("bx").toFloat(),
                bz = yb.getDouble("bz").toFloat(),
                y = yb.getDouble("y").toFloat()
            )

            val lakeArr = root.getJSONArray("lakes")
            val lakes = List(lakeArr.length()) { i ->
                val o = lakeArr.getJSONObject(i)
                BaliLake(
                    name = o.getString("name"),
                    x = o.getDouble("x").toFloat(),
                    z = o.getDouble("z").toFloat(),
                    r = o.getDouble("r").toFloat(),
                    y = o.getDouble("y").toFloat()
                )
            }

            val lblArr = root.getJSONArray("labels")
            val labels = List(lblArr.length()) { i ->
                val o = lblArr.getJSONObject(i)
                IslandLabel(
                    name = o.getString("name"),
                    x = o.getDouble("x").toFloat(),
                    z = o.getDouble("z").toFloat()
                )
            }

            val ferArr = root.getJSONArray("ferries")
            val ferries = List(ferArr.length()) { i ->
                val o = ferArr.getJSONObject(i)
                val pArr = o.getJSONArray("pts")
                val pts = FloatArray(pArr.length() * 2)
                for (k in 0 until pArr.length()) {
                    val pair = pArr.getJSONArray(k)
                    pts[k * 2] = pair.getDouble(0).toFloat()
                    pts[k * 2 + 1] = pair.getDouble(1).toFloat()
                }
                BaliFerry(o.getString("from"), o.getString("to"), o.getString("label"), pts)
            }

            val plArr = root.getJSONArray("places")
            val places = List(plArr.length()) { i ->
                val o = plArr.getJSONObject(i)
                BaliPlace(
                    id = o.getString("id"),
                    name = o.getString("name"),
                    shortName = o.getString("short"),
                    cat = o.getString("cat"),
                    desc = o.getString("desc"),
                    x = o.getDouble("x").toFloat(),
                    y = o.getDouble("y").toFloat(),
                    z = o.getDouble("z").toFloat(),
                    ax = o.getDouble("ax").toFloat(),
                    az = o.getDouble("az").toFloat(),
                    yaw = o.getDouble("yaw").toFloat()
                )
            }

            val rdArr = root.getJSONArray("roads")
            val roads = List(rdArr.length()) { i ->
                val o = rdArr.getJSONObject(i)
                val pArr = o.getJSONArray("pts")
                val pts = FloatArray(pArr.length()) { k -> pArr.getDouble(k).toFloat() }
                BaliRoad(
                    kind = o.getString("kind"),
                    zone = o.getString("zone"),
                    name = o.getString("name"),
                    yellowBridge = o.getBoolean("yellowBridge"),
                    pts = pts
                )
            }

            return BaliData(
                x0 = bounds.getDouble("x0").toFloat(),
                z0 = bounds.getDouble("z0").toFloat(),
                x1 = bounds.getDouble("x1").toFloat(),
                z1 = bounds.getDouble("z1").toFloat(),
                gx = gx,
                gz = gz,
                heights = heights,
                mats = mats,
                runway = runway,
                yellowBridge = yellowBridge,
                lakes = lakes,
                labels = labels,
                ferries = ferries,
                places = places,
                roads = roads
            )
        }
    }
}
