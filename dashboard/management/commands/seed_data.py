"""
Seeds MongoDB with realistic India PDS data using pymongo directly.
Run: python manage.py seed_data
"""
import random
from django.core.management.base import BaseCommand
from pds_project.mongo import get_collection

STATES = [
    {'name': 'Uttar Pradesh',   'pop': 235000000, 'poverty': 29.4, 'literacy': 67.7},
    {'name': 'Maharashtra',     'pop': 128000000, 'poverty': 17.4, 'literacy': 82.9},
    {'name': 'West Bengal',     'pop': 100000000, 'poverty': 25.7, 'literacy': 76.3},
    {'name': 'Madhya Pradesh',  'pop':  86000000, 'poverty': 36.7, 'literacy': 69.3},
    {'name': 'Rajasthan',       'pop':  81000000, 'poverty': 24.8, 'literacy': 66.1},
    {'name': 'Bihar',           'pop': 128000000, 'poverty': 51.9, 'literacy': 61.8},
    {'name': 'Tamil Nadu',      'pop':  77000000, 'poverty': 11.3, 'literacy': 80.1},
    {'name': 'Andhra Pradesh',  'pop':  54000000, 'poverty':  9.2, 'literacy': 67.0},
    {'name': 'Karnataka',       'pop':  68000000, 'poverty': 21.9, 'literacy': 75.4},
    {'name': 'Odisha',          'pop':  47000000, 'poverty': 32.6, 'literacy': 72.9},
    {'name': 'Gujarat',         'pop':  71000000, 'poverty': 16.6, 'literacy': 78.0},
    {'name': 'Jharkhand',       'pop':  40000000, 'poverty': 36.9, 'literacy': 66.4},
    {'name': 'Assam',           'pop':  36000000, 'poverty': 35.9, 'literacy': 72.2},
    {'name': 'Kerala',          'pop':  36000000, 'poverty':  7.1, 'literacy': 94.0},
    {'name': 'Chhattisgarh',    'pop':  31000000, 'poverty': 39.9, 'literacy': 70.3},
]

GRAIN_SHARE   = {'rice': 0.52, 'wheat': 0.38, 'coarse': 0.10}
YEARS         = ['2019-20', '2020-21', '2021-22', '2022-23', '2023-24']
YEAR_EFF      = {'2019-20': 0.838, '2020-21': 0.864, '2021-22': 0.872,
                 '2022-23': 0.895, '2023-24': 0.892}
FPS_PER_LAKH  = 3.4
PER_CAPITA_G  = 5000   # 5 kg NFSA entitlement in grams


class Command(BaseCommand):
    help = 'Seed MongoDB with realistic India PDS data'

    def handle(self, *args, **options):
        dist_col = get_collection('state_distribution')
        fci_col  = get_collection('fci_stock')
        ben_col  = get_collection('beneficiary_data')

        self.stdout.write('Clearing existing records...')
        dist_col.delete_many({})
        fci_col.delete_many({})
        ben_col.delete_many({})

        self.stdout.write('Seeding state_distribution...')
        self._seed_distribution(dist_col)

        self.stdout.write('Seeding fci_stock...')
        self._seed_fci(fci_col)

        self.stdout.write('Seeding beneficiary_data...')
        self._seed_beneficiary(ben_col)

        self.stdout.write(self.style.SUCCESS('Database seeded successfully!'))

    # ── State Distribution ─────────────────────────────────────────────────────
    def _seed_distribution(self, col):
        records = []
        for year in YEARS:
            base_eff = YEAR_EFF[year]
            for state in STATES:
                pop = state['pop']
                ben = int(pop * 0.67)
                fps = int(pop / 100000 * FPS_PER_LAKH)
                # State efficiency modifier
                mod = (
                    -(state['poverty'] - 20) * 0.003
                    + (state['literacy'] - 70) * 0.001
                    + random.uniform(-0.03, 0.03)
                )
                eff = max(0.75, min(0.99, base_eff + mod))

                for grain, share in GRAIN_SHARE.items():
                    for month in range(1, 13):
                        seasonal = 1.05 if month in [10, 11, 12, 1] else 1.0
                        alloc = int(pop * PER_CAPITA_G * share * seasonal)
                        offtake = int(alloc * eff * random.uniform(0.97, 1.0))
                        records.append({
                            'state':         state['name'],
                            'fiscal_year':   year,
                            'month':         month,
                            'grain_type':    grain,
                            'allocation_mt': alloc,
                            'offtake_mt':    min(offtake, alloc),
                            'population':    pop,
                            'beneficiaries': ben,
                            'fps_count':     fps,
                            'poverty_rate':  state['poverty'],
                            'literacy_rate': state['literacy'],
                        })

        col.insert_many(records)
        self.stdout.write(f'  Inserted {len(records)} state_distribution records')

    # ── FCI Stock ──────────────────────────────────────────────────────────────
    def _seed_fci(self, col):
        records = []
        opening = {'rice': 24_000_000, 'wheat': 31_000_000, 'coarse': 3_000_000}
        norms   = {'rice': 13_580_000, 'wheat': 20_520_000, 'coarse': 1_000_000}

        for year in YEARS:
            for grain in ['rice', 'wheat', 'coarse']:
                stock = opening[grain]
                for month in range(1, 13):
                    if grain == 'wheat' and month in [4, 5, 6]:
                        proc = random.randint(5_000_000, 9_000_000)
                    elif grain == 'rice' and month in [10, 11, 12]:
                        proc = random.randint(3_000_000, 6_000_000)
                    else:
                        proc = random.randint(100_000, 800_000)
                    pds_rel   = random.randint(1_500_000, 3_500_000)
                    other_rel = random.randint(100_000, 500_000)
                    closing   = max(0, stock + proc - pds_rel - other_rel)
                    records.append({
                        'fiscal_year':      year,
                        'month':            month,
                        'grain_type':       grain,
                        'opening_stock_mt': stock,
                        'procurement_mt':   proc,
                        'pds_release_mt':   pds_rel,
                        'other_release_mt': other_rel,
                        'closing_stock_mt': closing,
                        'buffer_norm_mt':   norms[grain],
                    })
                    stock = closing
            for g in ['rice', 'wheat', 'coarse']:
                opening[g] = int(opening[g] * random.uniform(0.95, 1.08))

        col.insert_many(records)
        self.stdout.write(f'  Inserted {len(records)} fci_stock records')

    # ── Beneficiary Data ───────────────────────────────────────────────────────
    def _seed_beneficiary(self, col):
        records = []
        for yi, year in enumerate(YEARS):
            for state in STATES:
                pop       = state['pop']
                hh        = int(pop / 4.4)
                aay_hh    = int(hh * 0.08)
                phh_hh    = int(hh * 0.59)
                total_fps = int(pop / 100000 * FPS_PER_LAKH)
                epos_pct  = min(0.99, 0.72 + yi * 0.055 + random.uniform(-0.02, 0.02))
                epos_fps  = int(total_fps * epos_pct)
                nfsa_cov  = min(99.9, 62 + yi * 2.1 + random.uniform(-1, 1))
                onorc     = int(pop * 0.015 * (yi + 1))
                sdg2      = min(95, 52 + yi * 4 + state['literacy'] * 0.1 - state['poverty'] * 0.05)
                sdg1      = min(90, 42 + yi * 3 - state['poverty'] * 0.2 + random.uniform(-2, 2))
                records.append({
                    'state':              state['name'],
                    'fiscal_year':        year,
                    'total_households':   hh,
                    'aay_households':     aay_hh,
                    'phh_households':     phh_hh,
                    'nfsa_coverage_pct':  round(nfsa_cov, 1),
                    'epos_enabled_fps':   epos_fps,
                    'total_fps':          total_fps,
                    'onorc_transactions': onorc,
                    'sdg2_index':         round(sdg2, 1),
                    'sdg1_index':         round(sdg1, 1),
                })

        col.insert_many(records)
        self.stdout.write(f'  Inserted {len(records)} beneficiary_data records')
