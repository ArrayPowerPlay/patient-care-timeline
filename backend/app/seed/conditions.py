"""Danh mục bệnh dùng để sinh dữ liệu: triệu chứng, chẩn đoán, sinh hiệu, thuốc khớp theo từng bệnh.

Toàn bộ nội dung là giả lập để minh hoạ giao diện, không dùng làm hướng dẫn điều trị.
"""

from dataclasses import dataclass, field

Range = tuple[float, float]


@dataclass(frozen=True)
class Vitals:
    """Khoảng giá trị sinh hiệu (thấp nhất, cao nhất) để bốc ngẫu nhiên."""

    temp: Range = (36.4, 37.1)
    pulse: Range = (66, 88)
    systolic: Range = (118, 142)
    diastolic: Range = (68, 84)
    resp: Range = (14, 18)
    spo2: Range = (95, 99)
    glucose: Range = (5.0, 7.4)


@dataclass(frozen=True)
class Episode:
    """Một kiểu nhập viện của một bệnh: lý do, triệu chứng, chẩn đoán, sinh hiệu lúc vào."""

    reason: str
    symptoms: tuple[str, ...]
    diagnosis: str
    discharge_diagnosis: str
    ward: str
    vitals: Vitals
    medicines: tuple[str, ...]


@dataclass(frozen=True)
class Condition:
    """Một nhóm bệnh chính cùng các kiểu nhập viện và nội dung chăm sóc tương ứng."""

    name: str
    weight: int
    ages: tuple[int, int]
    comorbidities: tuple[str, ...]
    episodes: tuple[Episode, ...]
    care_tasks: tuple[str, ...]
    care_notes: tuple[str, ...]
    home_vitals: Vitals = field(default_factory=Vitals)
    mental_share: float = 0.12  # tỉ lệ lần chăm sóc là tâm thần
    moods: tuple[str, ...] = ("Ổn định, hợp tác", "Hơi lo lắng về bệnh", "Mệt mỏi, ít nói")
    cognitions: tuple[str, ...] = ("Định hướng tốt", "Quên nhẹ các việc gần đây")
    risks: tuple[str, ...] = ("Thấp", "Thấp", "Trung bình")


CONDITIONS: tuple[Condition, ...] = (
    Condition(
        name="Tim mạch",
        weight=17,
        ages=(62, 92),
        comorbidities=("Tăng huyết áp", "Rung nhĩ", "Rối loạn mỡ máu", "Đái tháo đường típ 2"),
        episodes=(
            Episode(
                "Khó thở tăng dần, phù hai chân",
                ("Khó thở khi nằm", "Phù mắt cá chân hai bên", "Tăng cân nhanh", "Mệt khi gắng sức"),
                "Đợt cấp suy tim mạn",
                "Suy tim mạn, đã hết ứ dịch",
                "Khoa Tim mạch",
                Vitals(
                    pulse=(92, 118), systolic=(138, 168), diastolic=(82, 98), resp=(22, 28), spo2=(88, 93)
                ),
                ("Furosemide 40 mg", "Bisoprolol 2,5 mg", "Ramipril 2,5 mg", "Spironolactone 25 mg"),
            ),
            Episode(
                "Đau ngực trái khi gắng sức",
                ("Đau thắt ngực lan vai trái", "Vã mồ hôi", "Hồi hộp"),
                "Đau thắt ngực không ổn định",
                "Bệnh mạch vành, đã hết đau ngực",
                "Khoa Tim mạch",
                Vitals(
                    pulse=(84, 108), systolic=(142, 172), diastolic=(84, 100), resp=(18, 22), spo2=(94, 97)
                ),
                (
                    "Clopidogrel 75 mg",
                    "Atorvastatin 40 mg",
                    "Bisoprolol 2,5 mg",
                    "Glyceryl trinitrate xịt dưới lưỡi",
                ),
            ),
        ),
        care_tasks=("Theo dõi cân nặng", "Đo huyết áp", "Kiểm tra phù chân", "Rà soát thuốc lợi tiểu"),
        care_notes=(
            "Cân nặng ổn định so với lần trước.",
            "Nhắc người bệnh ăn nhạt.",
            "Còn phù nhẹ mắt cá chân.",
        ),
        home_vitals=Vitals(systolic=(124, 150), spo2=(94, 97)),
    ),
    Condition(
        name="Hô hấp",
        weight=16,
        ages=(58, 90),
        comorbidities=("Bệnh phổi tắc nghẽn mạn tính (COPD)", "Tăng huyết áp", "Loãng xương"),
        episodes=(
            Episode(
                "Khó thở và khò khè nhiều hơn thường ngày",
                ("Ho khạc đờm đục", "Khò khè", "Khó thở khi nói", "Tức ngực"),
                "Đợt cấp bệnh phổi tắc nghẽn mạn tính",
                "COPD ổn định sau đợt cấp",
                "Khoa Hô hấp",
                Vitals(temp=(36.8, 37.9), pulse=(96, 118), resp=(24, 30), spo2=(85, 91)),
                ("Salbutamol khí dung", "Prednisolone 30 mg", "Tiotropium hít", "Doxycycline 100 mg"),
            ),
            Episode(
                "Sốt, ho và đau ngực khi hít sâu",
                ("Sốt cao", "Ho có đờm vàng", "Đau ngực khi hít sâu", "Mệt lả"),
                "Viêm phổi mắc phải tại cộng đồng",
                "Viêm phổi đã điều trị ổn",
                "Khoa Hô hấp",
                Vitals(
                    temp=(38.2, 39.4),
                    pulse=(98, 120),
                    systolic=(104, 126),
                    diastolic=(60, 76),
                    resp=(22, 30),
                    spo2=(87, 93),
                ),
                ("Amoxicillin 500 mg", "Clarithromycin 500 mg", "Doxycycline 100 mg", "Paracetamol 1 g"),
            ),
        ),
        care_tasks=("Kiểm tra cách dùng bình hít", "Đo SpO₂", "Hướng dẫn tập thở", "Nghe phổi"),
        care_notes=("Dùng bình hít đúng cách.", "Đi lại trong nhà còn mệt.", "Đờm trong, không sốt."),
        home_vitals=Vitals(resp=(16, 20), spo2=(91, 95)),
    ),
    Condition(
        name="Đái tháo đường",
        weight=12,
        ages=(52, 86),
        comorbidities=("Tăng huyết áp", "Bệnh thần kinh ngoại biên", "Rối loạn mỡ máu", "Béo phì"),
        episodes=(
            Episode(
                "Vã mồ hôi, lú lẫn, đường huyết thấp",
                ("Vã mồ hôi", "Run tay", "Lú lẫn", "Đói cồn cào"),
                "Hạ đường huyết nặng",
                "Đái tháo đường, đã chỉnh liều thuốc",
                "Khoa Nội tiết",
                Vitals(pulse=(96, 116), resp=(16, 20), glucose=(2.1, 3.3)),
                ("Metformin 500 mg", "Insulin glargine (đã giảm liều)", "Glucose gel 40%"),
            ),
            Episode(
                "Vết loét bàn chân sưng đỏ, chảy dịch",
                ("Loét gan bàn chân", "Sưng đỏ quanh vết loét", "Sốt nhẹ", "Giảm cảm giác bàn chân"),
                "Nhiễm trùng loét bàn chân do đái tháo đường",
                "Loét bàn chân đang lành, hết nhiễm trùng",
                "Khoa Nội tiết",
                Vitals(temp=(37.6, 38.6), pulse=(88, 108), glucose=(13.5, 21.0)),
                ("Flucloxacillin 500 mg", "Clindamycin 300 mg", "Insulin glargine", "Metformin 500 mg"),
            ),
        ),
        care_tasks=("Thử đường huyết mao mạch", "Thay băng bàn chân", "Tiêm insulin", "Kiểm tra bàn chân"),
        care_notes=(
            "Vết thương khô, mô hạt tốt.",
            "Nhắc ăn đúng giờ sau khi tiêm.",
            "Đường huyết còn dao động.",
        ),
        home_vitals=Vitals(glucose=(7.0, 12.5)),
    ),
    Condition(
        name="Thận",
        weight=9,
        ages=(56, 88),
        comorbidities=("Bệnh thận mạn giai đoạn 4", "Tăng huyết áp", "Thiếu máu mạn"),
        episodes=(
            Episode(
                "Tiểu ít, buồn nôn, mệt nhiều",
                ("Tiểu ít", "Buồn nôn", "Phù mặt", "Chán ăn"),
                "Tổn thương thận cấp trên nền bệnh thận mạn",
                "Bệnh thận mạn, chức năng thận về mức nền",
                "Khoa Thận",
                Vitals(
                    pulse=(84, 104), systolic=(152, 184), diastolic=(88, 104), resp=(18, 24), spo2=(93, 97)
                ),
                ("Furosemide 80 mg", "Amlodipine 5 mg", "Sodium bicarbonate 500 mg", "Alfacalcidol 0,25 mcg"),
            ),
        ),
        care_tasks=(
            "Lấy máu kiểm tra chức năng thận",
            "Đo huyết áp",
            "Theo dõi lượng nước tiểu",
            "Rà soát thuốc",
        ),
        care_notes=("Huyết áp còn hơi cao.", "Nhắc hạn chế muối và kali.", "Lượng nước tiểu ổn định."),
        home_vitals=Vitals(systolic=(134, 158), diastolic=(76, 92)),
    ),
    Condition(
        name="Đột quỵ",
        weight=10,
        ages=(60, 91),
        comorbidities=("Tăng huyết áp", "Rung nhĩ", "Khó nuốt", "Yếu nửa người"),
        episodes=(
            Episode(
                "Đột ngột yếu nửa người, nói khó",
                ("Yếu tay chân một bên", "Méo miệng", "Nói khó"),
                "Nhồi máu não cấp",
                "Di chứng nhồi máu não, đang phục hồi chức năng",
                "Đơn vị Đột quỵ",
                Vitals(
                    pulse=(74, 98), systolic=(162, 192), diastolic=(90, 108), resp=(16, 20), spo2=(94, 97)
                ),
                ("Clopidogrel 75 mg", "Atorvastatin 40 mg", "Amlodipine 5 mg"),
            ),
            Episode(
                "Sặc khi ăn, sốt và ho",
                ("Ho sau khi ăn", "Sốt", "Thở nhanh", "Nuốt khó"),
                "Viêm phổi hít sau đột quỵ",
                "Viêm phổi hít đã ổn, cần ăn thức ăn xay mềm",
                "Đơn vị Đột quỵ",
                Vitals(temp=(38.0, 39.2), pulse=(96, 116), resp=(24, 30), spo2=(87, 92)),
                ("Co-amoxiclav 625 mg", "Metronidazole 400 mg", "Levofloxacin 500 mg", "Paracetamol 1 g"),
            ),
        ),
        care_tasks=(
            "Tập vận động tay chân",
            "Đánh giá khả năng nuốt",
            "Đo huyết áp",
            "Phòng ngừa loét tì đè",
        ),
        care_notes=(
            "Tự ngồi dậy được khi có người đỡ.",
            "Tay yếu cử động tốt hơn.",
            "Ăn thức ăn mềm, không sặc.",
        ),
        home_vitals=Vitals(systolic=(126, 150)),
        mental_share=0.2,
    ),
    Condition(
        name="Gãy xương",
        weight=11,
        ages=(68, 95),
        comorbidities=("Loãng xương", "Thoái hoá khớp", "Tăng huyết áp", "Hay té ngã"),
        episodes=(
            Episode(
                "Té ngã tại nhà, đau hông không đứng được",
                ("Đau khớp háng dữ dội", "Không đứng được", "Chân ngắn và xoay ngoài"),
                "Gãy cổ xương đùi",
                "Sau mổ gãy cổ xương đùi, đang tập đi",
                "Khoa Chấn thương chỉnh hình",
                Vitals(pulse=(88, 108), systolic=(132, 160), resp=(16, 20), spo2=(94, 98)),
                ("Paracetamol 1 g", "Oxycodone 5 mg", "Enoxaparin 40 mg", "Calcium và vitamin D3"),
            ),
            Episode(
                "Trượt ngã, đau và sưng cổ tay",
                ("Sưng cổ tay", "Biến dạng cổ tay", "Đau khi cử động"),
                "Gãy đầu dưới xương quay",
                "Gãy đầu dưới xương quay, đã bó bột",
                "Khoa Chấn thương chỉnh hình",
                Vitals(pulse=(80, 100), systolic=(128, 154)),
                ("Paracetamol 1 g", "Codeine 30 mg", "Alendronic acid 70 mg", "Calcium và vitamin D3"),
            ),
        ),
        care_tasks=("Thay băng vết mổ", "Tập đi với khung", "Đánh giá nguy cơ té ngã", "Đánh giá mức đau"),
        care_notes=(
            "Vết mổ khô, không đỏ.",
            "Đi được 10 mét với khung tập đi.",
            "Đau giảm so với tuần trước.",
        ),
    ),
    Condition(
        name="Nhiễm trùng",
        weight=11,
        ages=(64, 94),
        comorbidities=("Tăng huyết áp", "Đặt ống thông tiểu lâu ngày", "Suy dinh dưỡng nhẹ"),
        episodes=(
            Episode(
                "Sốt, tiểu buốt và lú lẫn",
                ("Sốt", "Tiểu buốt, tiểu rắt", "Lú lẫn mới xuất hiện", "Đau hông lưng"),
                "Nhiễm trùng đường tiết niệu",
                "Nhiễm trùng tiết niệu đã điều trị khỏi",
                "Khoa Lão khoa",
                Vitals(
                    temp=(38.1, 39.3), pulse=(94, 114), systolic=(102, 124), diastolic=(58, 74), resp=(18, 24)
                ),
                ("Cefalexin 500 mg", "Nitrofurantoin 100 mg", "Ciprofloxacin 500 mg", "Paracetamol 1 g"),
            ),
            Episode(
                "Cẳng chân sưng nóng đỏ, sốt",
                ("Sưng nóng đỏ cẳng chân", "Đau khi chạm", "Sốt, ớn lạnh"),
                "Viêm mô tế bào cẳng chân",
                "Viêm mô tế bào đã đỡ, còn sưng nhẹ",
                "Khoa Nội tổng hợp",
                Vitals(temp=(37.9, 39.0), pulse=(90, 110), resp=(16, 22)),
                ("Flucloxacillin 500 mg", "Clindamycin 300 mg", "Doxycycline 100 mg", "Paracetamol 1 g"),
            ),
        ),
        care_tasks=(
            "Thay ống thông tiểu",
            "Đo nhiệt độ",
            "Thay băng cẳng chân",
            "Kiểm tra việc uống kháng sinh",
        ),
        care_notes=("Không sốt, tỉnh táo.", "Nhắc uống đủ nước.", "Vùng da đỏ đã thu nhỏ."),
    ),
    Condition(
        name="Sa sút trí tuệ",
        weight=9,
        ages=(72, 96),
        comorbidities=("Bệnh Alzheimer", "Tăng huyết áp", "Tiểu không tự chủ", "Hay té ngã"),
        episodes=(
            Episode(
                "Lú lẫn tăng nhanh, kích động về đêm",
                ("Lú lẫn cấp", "Kích động về đêm", "Bỏ ăn", "Ngủ ngày thức đêm"),
                "Sảng trên nền sa sút trí tuệ",
                "Sa sút trí tuệ, đã hết sảng",
                "Khoa Lão khoa",
                Vitals(temp=(36.9, 37.9), pulse=(84, 106), resp=(16, 22), spo2=(94, 97)),
                ("Donepezil 10 mg", "Memantine 10 mg", "Melatonin 2 mg"),
            ),
        ),
        care_tasks=(
            "Hỗ trợ tắm rửa",
            "Kiểm tra hộp chia thuốc",
            "Đánh giá dinh dưỡng",
            "Kiểm tra an toàn trong nhà",
        ),
        care_notes=(
            "Người nhà hỗ trợ cho ăn.",
            "Đi lại được, cần người trông.",
            "Sụt 1 kg so với tháng trước.",
        ),
        mental_share=0.7,
        moods=("Bồn chồn, hay đi lại", "Bình tĩnh khi có người thân", "Dễ cáu gắt buổi chiều"),
        cognitions=(
            "Mất định hướng thời gian",
            "Không nhớ tên người thân",
            "Quên việc vừa làm, lặp lại câu hỏi",
        ),
        risks=("Trung bình", "Trung bình", "Cao"),
    ),
    Condition(
        name="Trầm cảm",
        weight=5,
        ages=(65, 88),
        comorbidities=("Mất ngủ mạn tính", "Đau mạn tính", "Suy giáp"),
        episodes=(
            Episode(
                "Bỏ ăn, không ra khỏi giường nhiều ngày",
                ("Buồn chán kéo dài", "Bỏ ăn uống", "Mất ngủ", "Sụt cân"),
                "Giai đoạn trầm cảm nặng, mất nước",
                "Trầm cảm, đã ăn uống trở lại",
                "Khoa Lão khoa",
                Vitals(pulse=(88, 106), systolic=(98, 116), diastolic=(56, 70)),
                ("Sertraline 50 mg", "Mirtazapine 15 mg", "Dung dịch bù nước uống"),
            ),
        ),
        care_tasks=("Theo dõi cân nặng", "Đánh giá dinh dưỡng", "Rà soát thuốc", "Đo huyết áp"),
        care_notes=("Ăn được hai bữa mỗi ngày.", "Cân nặng tăng nhẹ.", "Nhắc uống đủ nước."),
        home_vitals=Vitals(systolic=(108, 130)),
        mental_share=0.8,
        moods=("Buồn, khóc nhiều", "Thờ ơ, ít giao tiếp", "Khí sắc cải thiện"),
        cognitions=("Định hướng tốt", "Giảm tập trung"),
        risks=("Trung bình", "Cao", "Thấp"),
    ),
)

# Dị ứng và các thuốc phải tránh tương ứng.
ALLERGY_AVOID: dict[str, tuple[str, ...]] = {
    "Penicillin": ("Amoxicillin", "Co-amoxiclav", "Flucloxacillin", "Cefalexin"),
    "Codeine": ("Codeine", "Oxycodone"),
    "Thuốc nhóm quinolone": ("Ciprofloxacin", "Levofloxacin"),
    "Ibuprofen": (),
    "Hải sản": (),
    "Băng dính y tế": (),
}

MENTAL_PLANS = (
    "Thăm lại sau 1 tuần",
    "Điều chỉnh thuốc và theo dõi giấc ngủ",
    "Trao đổi với người nhà về cách chăm sóc",
    "Tham gia nhóm hoạt động ban ngày",
    "Đánh giá lại trí nhớ sau 4 tuần",
)

DISCHARGE_PLACES = (
    "Về nhà, có người thân chăm sóc",
    "Về nhà, có nhân viên hỗ trợ",
    "Viện dưỡng lão",
    "Cơ sở phục hồi chức năng",
)
