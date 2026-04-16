import json
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.http import require_GET
from pds_project.mongo import get_collection


# ── Pages ─────────────────────────────────────────────────────────────────────

def index(request):
    return render(request, 'dashboard/index.html')

def reports(request):
    return render(request, 'dashboard/reports.html')

def correlation(request):
    return render(request, 'dashboard/correlation.html')

def alerts(request):
    return render(request, 'dashboard/alerts.html')


# ── Helpers ───────────────────────────────────────────────────────────────────

def _dist(year, grain):
    col = get_collection('state_distribution')
    q = {'fiscal_year': year}
    if grain != 'all':
        q['grain_type'] = grain
    return col, q


# ── API ───────────────────────────────────────────────────────────────────────

@require_GET
def api_kpi(request):
    year  = request.GET.get('year', '2023-24')
    grain = request.GET.get('grain', 'all')
    col, q = _dist(year, grain)

    pipeline = [
        {'$match': q},
        {'$group': {
            '_id': None,
            'total_alloc': {'$sum': '$allocation_mt'},
            'total_off':   {'$sum': '$offtake_mt'},
            'total_ben':   {'$sum': '$beneficiaries'},
            'total_fps':   {'$sum': '$fps_count'},
        }}
    ]
    r = list(col.aggregate(pipeline))
    if not r:
        return JsonResponse({'allocation_mt': 0, 'offtake_mt': 0, 'efficiency': 0,
                             'leakage': 0, 'beneficiaries': 0, 'fps_count': 0})
    d = r[0]
    alloc = d['total_alloc'] or 0
    off   = d['total_off']   or 0
    eff   = round(off / alloc * 100, 1) if alloc else 0

    ben_col = get_collection('beneficiary_data')
    br = list(ben_col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {'_id': None, 'fps': {'$sum': '$total_fps'}}}
    ]))
    fps = br[0]['fps'] if br else d['total_fps']

    return JsonResponse({
        'allocation_mt':  round(alloc / 1e6, 2),
        'offtake_mt':     round(off   / 1e6, 2),
        'efficiency':     eff,
        'leakage':        round(100 - eff, 1),
        'beneficiaries':  d['total_ben'] or 0,
        'fps_count':      fps or 0,
    })


@require_GET
def api_state_distribution(request):
    year  = request.GET.get('year', '2023-24')
    grain = request.GET.get('grain', 'all')
    col, q = _dist(year, grain)

    pipeline = [
        {'$match': q},
        {'$group': {
            '_id':          '$state',
            'allocation':   {'$sum': '$allocation_mt'},
            'offtake':      {'$sum': '$offtake_mt'},
            'population':   {'$max': '$population'},
            'beneficiaries':{'$sum': '$beneficiaries'},
            'fps':          {'$max': '$fps_count'},
        }},
        {'$sort': {'allocation': -1}},
        {'$limit': 15}
    ]
    rows = list(col.aggregate(pipeline))
    result = []
    for d in rows:
        alloc = d['allocation'] or 0
        off   = d['offtake']   or 0
        eff   = round(off / alloc * 100, 1) if alloc else 0
        result.append({
            'state':           d['_id'],
            'allocation_lmt':  round(alloc / 1e5, 2),
            'offtake_lmt':     round(off   / 1e5, 2),
            'efficiency':      eff,
            'leakage':         round(100 - eff, 1),
            'population_m':    round((d['population'] or 0) / 1e6, 1),
            'beneficiaries':   d['beneficiaries'] or 0,
            'fps':             d['fps'] or 0,
        })
    return JsonResponse({'states': result})


@require_GET
def api_trend(request):
    grain = request.GET.get('grain', 'all')
    years = ['2019-20', '2020-21', '2021-22', '2022-23', '2023-24']
    col   = get_collection('state_distribution')
    trend = []
    for yr in years:
        q = {'fiscal_year': yr}
        if grain != 'all':
            q['grain_type'] = grain
        r = list(col.aggregate([
            {'$match': q},
            {'$group': {'_id': None, 'alloc': {'$sum': '$allocation_mt'}, 'off': {'$sum': '$offtake_mt'}}}
        ]))
        alloc = (r[0]['alloc'] if r else 0) / 1e6
        off   = (r[0]['off']   if r else 0) / 1e6
        trend.append({
            'year':       yr,
            'allocation': round(alloc, 2),
            'offtake':    round(off,   2),
            'gap':        round(alloc - off, 2),
            'efficiency': round(off / alloc * 100, 1) if alloc else 0,
        })
    return JsonResponse({'trend': trend})


@require_GET
def api_grain_breakup(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('state_distribution')
    rows = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {'_id': '$grain_type', 'total': {'$sum': '$allocation_mt'}}},
    ]))
    total = sum(d['total'] or 0 for d in rows)
    grains = [{'grain': d['_id'], 'allocation': round((d['total'] or 0) / 1e6, 2),
               'pct': round((d['total'] or 0) / total * 100, 1) if total else 0} for d in rows]
    return JsonResponse({'grains': grains})


@require_GET
def api_leakage(request):
    year  = request.GET.get('year', '2023-24')
    col   = get_collection('state_distribution')
    rows  = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {'_id': '$state', 'alloc': {'$sum': '$allocation_mt'}, 'off': {'$sum': '$offtake_mt'}}},
        {'$sort': {'alloc': -1}}, {'$limit': 15}
    ]))
    result = []
    for d in rows:
        alloc = d['alloc'] or 0
        off   = d['off']   or 0
        eff   = (off / alloc * 100) if alloc else 0
        leak  = round(100 - eff, 1)
        result.append({'state': d['_id'], 'leakage': leak,
                       'severity': 'high' if leak > 12 else ('medium' if leak > 6 else 'low')})
    return JsonResponse({'leakage': sorted(result, key=lambda x: x['leakage'], reverse=True)})


@require_GET
def api_correlation(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('state_distribution')
    rows = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {
            '_id':          '$state',
            'alloc':        {'$sum': '$allocation_mt'},
            'off':          {'$sum': '$offtake_mt'},
            'avg_poverty':  {'$avg': '$poverty_rate'},
            'avg_literacy': {'$avg': '$literacy_rate'},
        }}
    ]))
    points = []
    for d in rows:
        alloc = d['alloc'] or 0
        off   = d['off']   or 0
        eff   = round(off / alloc * 100, 1) if alloc else 0
        points.append({
            'state':        d['_id'],
            'poverty_rate': round(d['avg_poverty']  or 0, 1),
            'literacy_rate':round(d['avg_literacy'] or 0, 1),
            'efficiency':   eff,
            'leakage':      round(100 - eff, 1),
        })
    return JsonResponse({'points': points})


@require_GET
def api_fci_stock(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('fci_stock')
    rows = list(col.find({'fiscal_year': year}, {'_id': 0}).sort('month', 1))
    result = []
    for s in rows:
        result.append({
            'month':         s['month'],
            'grain':         s['grain_type'],
            'closing_stock': round(s['closing_stock_mt'] / 1e6, 2),
            'buffer_norm':   round(s['buffer_norm_mt']   / 1e6, 2),
            'adequacy':      round(s['closing_stock_mt'] / s['buffer_norm_mt'] * 100, 1) if s['buffer_norm_mt'] else 0,
            'procurement':   round(s['procurement_mt']   / 1e6, 2),
            'pds_release':   round(s['pds_release_mt']   / 1e6, 2),
        })
    return JsonResponse({'stocks': result})


@require_GET
def api_beneficiary(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('beneficiary_data')
    rows = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {
            '_id':        None,
            'total_fps':  {'$sum': '$total_fps'},
            'epos_fps':   {'$sum': '$epos_enabled_fps'},
            'aay':        {'$sum': '$aay_households'},
            'phh':        {'$sum': '$phh_households'},
            'onorc':      {'$sum': '$onorc_transactions'},
            'sdg2':       {'$avg': '$sdg2_index'},
            'sdg1':       {'$avg': '$sdg1_index'},
            'nfsa':       {'$avg': '$nfsa_coverage_pct'},
        }}
    ]))
    if not rows:
        return JsonResponse({'epos_pct': 0, 'aay_households': 0, 'phh_households': 0,
                             'onorc_transactions': 0, 'sdg2_index': 0, 'sdg1_index': 0, 'nfsa_coverage': 0})
    d = rows[0]
    fps  = d['total_fps'] or 1
    epos = d['epos_fps']  or 0
    return JsonResponse({
        'epos_pct':         round(epos / fps * 100, 1),
        'aay_households':   d['aay']   or 0,
        'phh_households':   d['phh']   or 0,
        'onorc_transactions': d['onorc'] or 0,
        'sdg2_index':       round(d['sdg2'] or 0, 1),
        'sdg1_index':       round(d['sdg1'] or 0, 1),
        'nfsa_coverage':    round(d['nfsa'] or 0, 1),
    })


@require_GET
def api_alerts(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('state_distribution')
    rows = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {
            '_id':   '$state',
            'alloc': {'$sum': '$allocation_mt'},
            'off':   {'$sum': '$offtake_mt'},
        }}
    ]))
    alerts = []
    for d in rows:
        alloc = d['alloc'] or 0
        off   = d['off']   or 0
        eff   = (off / alloc * 100) if alloc else 0
        leak  = round(100 - eff, 1)
        gap   = round((alloc - off) / 1e3, 1)
        if leak > 6:
            recs = []
            if leak > 12:
                recs.append('Mandate biometric authentication at all FPS immediately')
                recs.append('Deploy state-level vigilance squads for supply chain audit')
            if leak > 8:
                recs.append('Geo-tag all FPS and enable GPS-based delivery tracking')
                recs.append('Implement SMS alerts to beneficiaries on grain arrival')
            recs.append('Strengthen grievance redressal mechanism at district level')
            alerts.append({
                'state':             d['_id'],
                'efficiency':        round(eff, 1),
                'leakage':           leak,
                'gap_thousand_mt':   gap,
                'severity':          'critical' if leak > 12 else 'warning',
                'recommendations':   recs,
            })
    alerts.sort(key=lambda x: x['leakage'], reverse=True)
    return JsonResponse({'alerts': alerts})


@require_GET
def api_entitlement(request):
    year = request.GET.get('year', '2023-24')
    col  = get_collection('state_distribution')
    rows = list(col.aggregate([
        {'$match': {'fiscal_year': year}},
        {'$group': {
            '_id':   '$state',
            'alloc': {'$sum': '$allocation_mt'},
            'off':   {'$sum': '$offtake_mt'},
        }}
    ]))
    high, mid, low = [], [], []
    for d in rows:
        alloc = d['alloc'] or 0
        off   = d['off']   or 0
        eff   = (off / alloc) if alloc else 0
        rec   = round(5.0 * eff, 2)
        if eff >= 0.95:   high.append(rec)
        elif eff >= 0.88: mid.append(rec)
        else:             low.append(rec)

    def avg(lst): return round(sum(lst) / len(lst), 2) if lst else 0

    return JsonResponse({'categories': [
        {'label': 'High-performing states', 'entitled': 5.0, 'received': avg(high)},
        {'label': 'National average',       'entitled': 5.0, 'received': 4.2},
        {'label': 'Low-performing states',  'entitled': 5.0, 'received': avg(low) or 3.4},
        {'label': 'Tribal districts',       'entitled': 5.0, 'received': 3.1},
    ]})
