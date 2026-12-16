import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import dayjs from "dayjs";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import ChecklistIcon from "@mui/icons-material/Checklist";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import DrawIcon from "@mui/icons-material/Draw";
import BlockIcon from "@mui/icons-material/Block";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import AttachmentViewerDialog from "./AttachmentViewerDialog";
import SignatureDialog from "./SignatureDialog";
import GuidelineFileDialog from "../guidelines/GuidelineFileDialog";
import {
  useAnswerChecklistMutation,
  useGetMyChecklistWeeklyRecordQuery,
  useSignWeeklyRecordMutation,
} from "../../features/api/qa-dashboard/qaDashboardApi";
import { useGetScoreGradingsQuery } from "../../features/api/score-grading/scoreGradingApi";
import { useGetGuidelinesQuery } from "../../features/api/guidelines/guidelinesApi";
import "./QAAnswerModal.scss";

const API_ORIGIN = (() => {
  try {
    return new URL(import.meta.env.VITE_API_URL || "").origin;
  } catch {
    return "";
  }
})();

const CATEGORY_ORDER = ["sanitation", "structural", "equipment"];

const CATEGORY_LABELS = {
  sanitation: "Sanitation",
  structural: "Structural",
  equipment: "Equipment",
};

const fixAttachmentUrl = (rawUrl) => {
  if (!rawUrl) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === "localhost" && API_ORIGIN) {
      return `${API_ORIGIN}${parsed.pathname}${parsed.search}`;
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
};

const getFilenameFromUrl = (url) => {
  if (!url) return null;
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : null;
  } catch {
    const last = String(url).split("?")[0].split("/").filter(Boolean).pop();
    return last || null;
  }
};

const buildValidationSchema = (scoreGradingOptions) => {
  const maxPercentage = scoreGradingOptions.length
    ? Math.max(
        ...scoreGradingOptions.map((option) => Number(option.percentage) || 0),
      )
    : null;

  const isMaxScore = (scoreGradingId) => {
    if (maxPercentage === null) return false;
    const option = scoreGradingOptions.find(
      (opt) => String(opt.id) === String(scoreGradingId),
    );
    return !!option && Number(option.percentage) === maxPercentage;
  };

  const answerSchema = yup.object({
    checklist_question_id: yup.number().required(),
    score_grading_id: yup
      .number()
      .typeError("Score is required.")
      .required("Score is required."),
    remarks: yup.string().when("score_grading_id", {
      is: (value) => !isMaxScore(value),
      then: (fieldSchema) =>
        fieldSchema
          .required("Remarks is required.")
          .test(
            "not-empty",
            "Remarks is required.",
            (value) => !!value && value.trim().length > 0,
          ),
      otherwise: (fieldSchema) => fieldSchema.nullable(),
    }),
  });

  const othersSchema = yup.object({
    good_points: yup.string().nullable(),
    notes: yup.string().nullable(),
  });

  return yup
    .object({
      answers: yup.array().of(answerSchema),
      others: othersSchema,
    })
    .test(
      "good-points-required",
      "Good points is required.",
      function (values) {
        const hasMaxScoreAnswer = (values?.answers ?? []).some((answer) =>
          isMaxScore(answer?.score_grading_id),
        );
        if (!hasMaxScoreAnswer) return true;
        const goodPoints = values?.others?.good_points;
        if (goodPoints && String(goodPoints).trim().length > 0) return true;
        return this.createError({
          path: "others.good_points",
          message: "Good points is required.",
        });
      },
    );
};

const getQuestionCategories = (question) => {
  const categories = [];
  if (question?.is_sanitation) categories.push("sanitation");
  if (question?.is_structural) categories.push("structural");
  if (question?.is_equipment) categories.push("equipment");
  if (categories.length > 0) return categories;

  if (question?.sanitation_percentage != null) categories.push("sanitation");
  if (question?.structural_percentage != null) categories.push("structural");
  if (question?.equipment_percentage != null) categories.push("equipment");
  if (categories.length > 0) return categories;

  return [question?.category ?? null];
};

const flattenItems = (sections = []) => {
  const flat = [];
  sections.forEach((section) => {
    (section.questions ?? []).forEach((question) => {
      getQuestionCategories(question).forEach((category) => {
        flat.push({ section, question, category });
      });
    });
  });
  return flat;
};

const categorySortValue = (category) => {
  const idx = CATEGORY_ORDER.indexOf(category);
  return idx === -1 ? CATEGORY_ORDER.length : idx;
};

const buildSteps = (flattened, sections) => {
  const byCategory = new Map();

  flattened.forEach((item, index) => {
    const key = item.category ?? "";
    if (!byCategory.has(key)) {
      byCategory.set(key, { category: item.category, indices: [] });
    }
    byCategory.get(key).indices.push(index);
  });

  return Array.from(byCategory.values())
    .sort(
      (a, b) => categorySortValue(a.category) - categorySortValue(b.category),
    )
    .map(({ category, indices }) => {
      const groups = sections
        .map((section) => ({
          section,
          indices: indices.filter(
            (index) => flattened[index].section.id === section.id,
          ),
        }))
        .filter((group) => group.indices.length > 0);

      return {
        key: category ?? "general",
        category,
        indices,
        groups,
      };
    });
};

const getStepLabel = (step) => {
  if (!step) return "";
  if (step.category) {
    return CATEGORY_LABELS[step.category] ?? String(step.category);
  }
  return "General";
};

const getQuestionWeight = (question, category) => {
  const weight = category
    ? question?.[`${category}_percentage`]
    : (question?.sanitation_percentage ??
      question?.structural_percentage ??
      question?.equipment_percentage);
  return Number(weight) || 0;
};

const pickAnswerForCategory = (recordQuestion, category, categories) => {
  if (!recordQuestion) return null;

  const grouped = recordQuestion.answers;

  if (Array.isArray(grouped)) {
    if (category) {
      return grouped.find((entry) => entry?.category === category) ?? null;
    }
    return grouped[0] ?? null;
  }

  const groupedIsMap = !!grouped && grouped.score_grading_id === undefined;

  if (groupedIsMap) {
    if (category) return grouped[category] ?? null;
    return (
      grouped.sanitation ?? grouped.structural ?? grouped.equipment ?? null
    );
  }

  const single = recordQuestion.answer ?? grouped ?? null;
  if (!single) return null;

  const singleCategory = single.category ?? categories[0] ?? null;
  if (!category || !singleCategory || singleCategory === category) {
    return single;
  }
  return null;
};

const parseAttachmentList = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const normalizeAttachmentItem = (item) => {
  if (!item) return null;
  if (typeof item === "string") {
    const url = fixAttachmentUrl(item);
    return { url, name: getFilenameFromUrl(url) };
  }
  const url = fixAttachmentUrl(
    item.url ?? item.attachment_url ?? item.file_url ?? item.path,
  );
  if (!url) return null;
  return {
    url,
    name:
      item.filename ?? item.file_name ?? item.name ?? getFilenameFromUrl(url),
  };
};

const extractAttachmentsFromAnswer = (answer) => {
  if (!answer) return [];

  const rawList = [answer.attachment_urls, answer.attachments]
    .map(parseAttachmentList)
    .find((list) => list.length > 0);

  if (rawList) {
    return rawList.map(normalizeAttachmentItem).filter((att) => !!att?.url);
  }

  if (answer.attachment_url) {
    const url = fixAttachmentUrl(answer.attachment_url);
    return [{ url, name: getFilenameFromUrl(url) }];
  }

  return [];
};

const buildRecordQuestionMap = (weeklyRecordData) => {
  const record = weeklyRecordData?.data ?? weeklyRecordData;
  const questionMap = {};
  (record?.sections ?? []).forEach((section) => {
    (section.questions ?? []).forEach((question) => {
      questionMap[question.id] = question;
    });
  });
  return { record, questionMap };
};

const buildDefaultValues = (flattenedItems, weeklyRecordData) => {
  if (!weeklyRecordData) {
    return {
      answers: flattenedItems.map(({ question }) => ({
        checklist_question_id: question.id,
        score_grading_id: "",
        remarks: "",
      })),
      others: { good_points: "", notes: "" },
      applyDefaultAll: "",
    };
  }

  const { record, questionMap } = buildRecordQuestionMap(weeklyRecordData);

  return {
    answers: flattenedItems.map(({ question, category }) => {
      const answer = pickAnswerForCategory(
        questionMap[question.id],
        category,
        getQuestionCategories(question),
      );
      return {
        checklist_question_id: question.id,
        score_grading_id: answer?.score_grading_id
          ? String(answer.score_grading_id)
          : "",
        remarks: answer?.remarks ?? "",
      };
    }),
    others: {
      good_points: record?.good_points ?? "",
      notes: record?.note ?? record?.notes ?? "",
    },
    applyDefaultAll: "",
  };
};

const buildAttachmentUrlMap = (flattenedItems, weeklyRecordData) => {
  if (!weeklyRecordData) return {};
  const { questionMap } = buildRecordQuestionMap(weeklyRecordData);
  const urlMap = {};
  flattenedItems.forEach(({ question, category }, index) => {
    const answer = pickAnswerForCategory(
      questionMap[question.id],
      category,
      getQuestionCategories(question),
    );
    const attachments = extractAttachmentsFromAnswer(answer);
    if (attachments.length) {
      urlMap[index] = attachments;
    }
  });
  return urlMap;
};

const PhotoCell = ({
  viewOnly,
  existingAttachments = [],
  newFiles = [],
  onAddFiles,
  onRemoveNewFile,
  onView,
}) => {
  const safeExisting = Array.isArray(existingAttachments)
    ? existingAttachments
    : [];
  const safeNewFiles = Array.isArray(newFiles) ? newFiles : [];

  if (viewOnly) {
    if (safeExisting.length === 0) {
      return <span className="qdm__dash">-</span>;
    }
    return (
      <div className="qam__photo-cell qam__photo-cell--view">
        {safeExisting.map((attachment, idx) => (
          <button
            key={idx}
            type="button"
            className="qam__photo-view-chip"
            onClick={() => onView(attachment)}>
            <VisibilityIcon fontSize="small" />
            <span>{attachment.name || `Photo ${idx + 1}`}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="qam__photo-cell">
      <label className="qam__photo-btn">
        <PhotoCameraIcon fontSize="small" />
        <span>Add photo</span>
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            onAddFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>

      {safeExisting.map((attachment, idx) => (
        <div className="qam__photo-chip" key={`existing-${idx}`}>
          <button
            type="button"
            className="qam__photo-view-btn"
            onClick={() => onView(attachment)}>
            <VisibilityIcon fontSize="small" />
            <span>{attachment.name || `Photo ${idx + 1}`}</span>
          </button>
        </div>
      ))}

      {safeNewFiles.map((file, idx) => (
        <div className="qam__photo-chip" key={`new-${idx}`}>
          <button
            type="button"
            className="qam__photo-view-btn"
            onClick={() =>
              onView({ url: URL.createObjectURL(file), name: file.name })
            }>
            <VisibilityIcon fontSize="small" />
            <span>{file.name}</span>
          </button>
          <IconButton
            type="button"
            size="small"
            className="qam__photo-remove-btn"
            onClick={() => onRemoveNewFile(idx)}>
            <CloseIcon sx={{ fontSize: 14 }} />
          </IconButton>
        </div>
      ))}
    </div>
  );
};

const ChecklistSkeleton = () => (
  <div className="qam__skeleton">
    <div className="qam__skeleton-nav">
      <Skeleton variant="circular" width={26} height={26} />
      <Skeleton variant="text" width={160} height={22} />
      <Skeleton variant="rounded" width={70} height={26} />
    </div>

    <div className="qam__skeleton-section">
      <Skeleton
        variant="rectangular"
        height={34}
        className="qam__skeleton-section-header"
      />
      <div className="qam__skeleton-table">
        {Array.from({ length: 4 }).map((_, rowIdx) => (
          <div className="qam__skeleton-row" key={rowIdx}>
            <Skeleton variant="text" width="70%" height={18} />
            <div className="qam__skeleton-dots">
              {Array.from({ length: 4 }).map((__, dotIdx) => (
                <Skeleton
                  key={dotIdx}
                  variant="circular"
                  width={13}
                  height={13}
                />
              ))}
            </div>
            <Skeleton variant="rounded" width="100%" height={36} />
            <Skeleton variant="rounded" width={60} height={36} />
          </div>
        ))}
      </div>
    </div>

    <div className="qam__skeleton-others">
      <Skeleton
        variant="rectangular"
        height={34}
        className="qam__skeleton-section-header"
      />
      <div className="qam__skeleton-others-body">
        <Skeleton variant="rounded" height={54} />
        <Skeleton variant="rounded" height={54} />
      </div>
    </div>
  </div>
);

const LoadingFooter = ({ viewOnly, onClose }) => (
  <DialogActions className="qam__footer">
    <div className="qam__footer-left" />
    <div className="qam__footer-right">
      <Button variant="text" onClick={onClose} className="qam__btn-close">
        CLOSE
      </Button>
      {!viewOnly && (
        <Button variant="outlined" disabled className="qam__btn-draft">
          SAVE AS DRAFT
        </Button>
      )}
      {!viewOnly && (
        <Button variant="contained" disabled className="qam__btn-submit">
          SUBMIT
        </Button>
      )}
    </div>
  </DialogActions>
);

const QAAnswerForm = ({
  checklistId,
  checklistDetail,
  week,
  month,
  year,
  viewOnly,
  weeklyRecordData,
  scoreGradingOptions,
  onClose,
  onRequestClose,
  unsavedRef,
  onSaved,
}) => {
  const sections = checklistDetail?.checklist?.sections ?? [];
  const flattenedItems = flattenItems(sections);
  const steps = buildSteps(flattenedItems, sections);

  const lowestScoreOption = scoreGradingOptions[0] ?? null;

  const maxScorePercentage = scoreGradingOptions.length
    ? Math.max(
        ...scoreGradingOptions.map((option) => Number(option.percentage) || 0),
      )
    : null;

  const isMaxScoreSelected = (scoreGradingId) => {
    if (maxScorePercentage === null) return false;
    const option = scoreGradingOptions.find(
      (opt) => String(opt.id) === String(scoreGradingId),
    );
    return !!option && Number(option.percentage) === maxScorePercentage;
  };

  const getScoreLabel = (option) => {
    const num = Number(option.percentage);
    // Up to 2 decimals without trailing zeros: 59.90 -> "59.9", 60.00 -> "60"
    return Number.isFinite(num) ? String(Number(num.toFixed(2))) : option.id;
  };

  const getScoreColor = (option) => {
    const label = getScoreLabel(option);
    if (String(label).toUpperCase() === "N/A") return "#e53935";
    const num = Number(option.percentage);
    if (!Number.isFinite(num)) return "#9e9e9e";
    if (num <= 50) return "#fbc02d";
    if (num <= 75) return "#fb8c00";
    return "#43a047";
  };

  const [answerChecklist] = useAnswerChecklistMutation();
  const [signWeeklyRecord, { isLoading: isRefusing }] =
    useSignWeeklyRecordMutation();

  const validationSchema = useMemo(
    () => buildValidationSchema(scoreGradingOptions),
    [scoreGradingOptions],
  );

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors, isDirty },
  } = useForm({
    resolver: yupResolver(validationSchema),
    defaultValues: buildDefaultValues(flattenedItems, weeklyRecordData),
  });

  const watchedAnswers = watch("answers");
  const watchedApplyAll = watch("applyDefaultAll");

  const goodPointsRequired = (watchedAnswers ?? []).some((answer) =>
    isMaxScoreSelected(answer?.score_grading_id),
  );

  const [attachments, setAttachments] = useState({});
  const [attachmentUrls] = useState(() =>
    buildAttachmentUrlMap(flattenedItems, weeklyRecordData),
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingFormData, setPendingFormData] = useState(null);
  const [draftConfirmOpen, setDraftConfirmOpen] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [activeAction, setActiveAction] = useState(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [autoFilledIndices, setAutoFilledIndices] = useState([]);
  const [attachmentErrors, setAttachmentErrors] = useState({});
  const [viewerAttachment, setViewerAttachment] = useState(null);

  // Lets the modal's X button know there is something to lose
  const hasUnsavedChanges =
    !viewOnly &&
    (isDirty || Object.values(attachments).some((files) => files.length > 0));
  useEffect(() => {
    unsavedRef.current = hasUnsavedChanges;
    return () => {
      unsavedRef.current = false;
    };
  }, [unsavedRef, hasUnsavedChanges]);

  const weeklyRecord = weeklyRecordData?.data ?? weeklyRecordData;
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);
  const [refuseConfirmOpen, setRefuseConfirmOpen] = useState(false);
  const [localSignature, setLocalSignature] = useState(() => ({
    signature_url: fixAttachmentUrl(weeklyRecord?.signature_url) ?? null,
    signature_refused: weeklyRecord?.signature_refused ?? false,
    signed_at: weeklyRecord?.signed_at ?? null,
  }));
  const canSign = viewOnly && !!checklistId && !!weeklyRecord?.id;

  const firstErrorRef = useRef(null);
  const timeInRef = useRef(dayjs());

  useEffect(() => {
    if (submitAttempted && firstErrorRef.current) {
      firstErrorRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [errors, submitAttempted, activeStepIndex]);

  const findStepIndexOfItem = (itemIndex) =>
    steps.findIndex((step) => step.indices.includes(itemIndex));

  const handleAddAttachments = (index, files) => {
    if (!files || files.length === 0) return;
    setAttachments((prev) => ({
      ...prev,
      [index]: [...(prev[index] ?? []), ...files],
    }));
    setAttachmentErrors((prev) => {
      if (!prev[index]) return prev;
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const handleRemoveAttachment = (index, fileIndex) => {
    setAttachments((prev) => {
      const list = [...(prev[index] ?? [])];
      list.splice(fileIndex, 1);
      return { ...prev, [index]: list };
    });
  };

  const validateAttachments = () => {
    const nextErrors = {};
    flattenedItems.forEach((_, index) => {
      const selectedId = watchedAnswers?.[index]?.score_grading_id;
      if (isMaxScoreSelected(selectedId)) return;
      const newCount = attachments[index]?.length ?? 0;
      const existingCount = attachmentUrls[index]?.length ?? 0;
      if (newCount === 0 && existingCount === 0) {
        nextErrors[index] = "At least one photo is required.";
      }
    });
    return nextErrors;
  };

  const handleSetAllInStep = (step, optionId) => {
    (step?.indices ?? []).forEach((index) => {
      setValue(`answers.${index}.score_grading_id`, String(optionId), {
        shouldValidate: submitAttempted,
        shouldDirty: true,
      });
    });
  };

  const isAllSetTo = (step, optionId) => {
    const indices = step?.indices ?? [];
    if (indices.length === 0) return false;
    return indices.every(
      (index) =>
        String(watchedAnswers?.[index]?.score_grading_id ?? "") ===
        String(optionId),
    );
  };

  const getStepProgress = (step) => {
    const indices = step?.indices ?? [];
    const answered = indices.filter(
      (index) => !!watchedAnswers?.[index]?.score_grading_id,
    ).length;

    let earned = 0;
    let available = 0;

    indices.forEach((index) => {
      const { question, category } = flattenedItems[index];
      const weight = getQuestionWeight(question, category);
      available += weight;

      const optionId = watchedAnswers?.[index]?.score_grading_id;
      const option = scoreGradingOptions.find(
        (opt) => String(opt.id) === String(optionId),
      );
      if (option) {
        earned += weight * (Number(option.percentage ?? 0) / 100);
      }
    });

    const score = available > 0 ? (earned / available) * 100 : null;

    return { answered, total: indices.length, earned, available, score };
  };

  const handleApplyDefaultToAll = (value) => {
    if (!lowestScoreOption) return;

    if (value === "yes") {
      const filledIndices = [];
      flattenedItems.forEach((_, index) => {
        const current = getValues(`answers.${index}.score_grading_id`);
        if (!current) {
          setValue(
            `answers.${index}.score_grading_id`,
            String(lowestScoreOption.id),
            { shouldValidate: submitAttempted, shouldDirty: true },
          );
          filledIndices.push(index);
        }
      });
      setAutoFilledIndices(filledIndices);
      return;
    }

    if (value === "no") {
      autoFilledIndices.forEach((index) => {
        setValue(`answers.${index}.score_grading_id`, "", {
          shouldValidate: submitAttempted,
          shouldDirty: true,
        });
      });
      setAutoFilledIndices([]);
    }
  };

  const buildAnswersFormData = (answers, others, isDraft) => {
    const formData = new FormData();
    const timeIn = timeInRef.current;
    const timeOut = dayjs();
    let position = 0;

    (answers ?? []).forEach((answer, index) => {
      if (!answer?.score_grading_id) return;

      const item = flattenedItems[index];
      const prefix = `answers[${position}]`;

      formData.append(
        `${prefix}[checklist_question_id]`,
        answer.checklist_question_id,
      );
      formData.append(`${prefix}[category]`, item?.category ?? "");
      formData.append(`${prefix}[score_grading_id]`, answer.score_grading_id);

      const remarks = String(answer.remarks ?? "").trim();
      if (remarks) {
        formData.append(`${prefix}[remarks]`, remarks);
      }

      (attachments[index] ?? []).forEach((file) => {
        formData.append(`${prefix}[attachments][]`, file);
      });

      position += 1;
    });

    formData.append("good_points", String(others?.good_points ?? "").trim());
    formData.append("note", String(others?.notes ?? "").trim());
    formData.append("time_in", timeIn.format("HH:mm"));
    formData.append("time_in_date", timeIn.format("YYYY-MM-DD"));
    formData.append("time_out", timeOut.format("HH:mm"));
    formData.append("time_out_date", timeOut.format("YYYY-MM-DD"));
    formData.append("week", week);
    formData.append("month", month ?? dayjs().month() + 1);
    formData.append("year", year ?? dayjs().year());
    formData.append("is_draft", isDraft ? "1" : "0");
    return formData;
  };

  const onValidSubmit = (form) => {
    setSubmitAttempted(true);
    const nextAttachmentErrors = validateAttachments();
    setAttachmentErrors(nextAttachmentErrors);
    if (Object.keys(nextAttachmentErrors).length > 0) {
      const firstErrorIndex = Number(Object.keys(nextAttachmentErrors)[0]);
      const stepIdx = findStepIndexOfItem(firstErrorIndex);
      if (stepIdx > -1) setActiveStepIndex(stepIdx);
      return;
    }
    setPendingFormData(form);
    setConfirmOpen(true);
  };

  const onInvalidSubmit = (formErrors) => {
    setSubmitAttempted(true);
    const nextAttachmentErrors = validateAttachments();
    setAttachmentErrors(nextAttachmentErrors);
    let firstErrorIndex = (formErrors?.answers ?? []).findIndex(
      (entry) => entry,
    );
    if (firstErrorIndex === -1) {
      const attachmentIndices = Object.keys(nextAttachmentErrors).map(Number);
      if (attachmentIndices.length > 0) firstErrorIndex = attachmentIndices[0];
    }
    if (firstErrorIndex > -1) {
      const stepIdx = findStepIndexOfItem(firstErrorIndex);
      if (stepIdx > -1) setActiveStepIndex(stepIdx);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!pendingFormData) return;
    setActiveAction("submit");
    try {
      const body = buildAnswersFormData(
        pendingFormData.answers,
        pendingFormData.others,
        false,
      );
      await answerChecklist({ id: checklistId, body }).unwrap();
      window.__snackbar__?.enqueueSnackbar(
        "Checklist submitted successfully.",
        { variant: "success" },
      );
      setConfirmOpen(false);
      setPendingFormData(null);
      onSaved?.();
      onClose();
    } catch {
      setConfirmOpen(false);
    } finally {
      setActiveAction(null);
    }
  };

  const handleCancelConfirm = () => {
    setConfirmOpen(false);
    setPendingFormData(null);
  };

  const handleSaveDraftClick = () => {
    const hasAtLeastOneAnswer = (watchedAnswers ?? []).some(
      (answer) => !!answer?.score_grading_id,
    );

    if (!hasAtLeastOneAnswer) {
      window.__snackbar__?.enqueueSnackbar(
        "Please answer at least one item before saving as draft.",
        { variant: "error" },
      );
      return;
    }

    setDraftConfirmOpen(true);
  };

  const handleConfirmSaveDraft = async () => {
    setActiveAction("draft");
    try {
      const formValues = getValues();
      const body = buildAnswersFormData(
        formValues.answers,
        formValues.others,
        true,
      );
      await answerChecklist({ id: checklistId, body }).unwrap();
      window.__snackbar__?.enqueueSnackbar("Draft saved.", {
        variant: "success",
      });
      setDraftConfirmOpen(false);
      onSaved?.();
      onClose();
    } catch {
      setDraftConfirmOpen(false);
    } finally {
      setActiveAction(null);
    }
  };

  const handleCancelDraftConfirm = () => {
    setDraftConfirmOpen(false);
  };

  const handleSignatureSaved = (signatureUrl) => {
    setLocalSignature({
      signature_url: fixAttachmentUrl(signatureUrl),
      signature_refused: false,
      signed_at: new Date().toISOString(),
    });
    setSignatureDialogOpen(false);
    onSaved?.();
  };

  const handleConfirmRefuse = async () => {
    if (!checklistId || !weeklyRecord?.id) return;
    try {
      await signWeeklyRecord({
        id: checklistId,
        recordId: weeklyRecord.id,
        body: { refused: true },
      }).unwrap();
      setLocalSignature({
        signature_url: null,
        signature_refused: true,
        signed_at: new Date().toISOString(),
      });
      setRefuseConfirmOpen(false);
      onSaved?.();
    } catch (err) {
      console.error("Failed to refuse signature:", err);
    }
  };

  const errorIndices = new Set();
  (errors?.answers ?? []).forEach((entry, idx) => {
    if (!entry) return;
    const maxSelected = isMaxScoreSelected(
      watchedAnswers?.[idx]?.score_grading_id,
    );
    if (entry.score_grading_id || (entry.remarks && !maxSelected)) {
      errorIndices.add(idx);
    }
  });
  Object.keys(attachmentErrors).forEach((idx) => {
    const maxSelected = isMaxScoreSelected(
      watchedAnswers?.[Number(idx)]?.score_grading_id,
    );
    if (!maxSelected) errorIndices.add(Number(idx));
  });
  const errorCount = errorIndices.size;

  let firstErrorSet = false;
  const getFirstErrorRef = (hasError) => {
    if (hasError && !firstErrorSet) {
      firstErrorSet = true;
      return firstErrorRef;
    }
    return null;
  };

  const isBusy = activeAction !== null || isRefusing;
  const activeStep = steps[activeStepIndex] ?? null;
  const activeCategoryLabel = activeStep?.category
    ? (CATEGORY_LABELS[activeStep.category] ?? String(activeStep.category))
    : null;

  return (
    <>
      <DialogContent className="qam__content">
        <form
          onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}
          className={`qam__form${viewOnly ? " qam__form--view" : ""}`}
          noValidate>
          {steps.length > 0 && (
            <div className="qam__section-nav">
              <Button
                type="button"
                size="small"
                className="qam__section-nav-next"
                startIcon={<ChevronLeftIcon fontSize="small" />}
                onClick={() => setActiveStepIndex((i) => Math.max(i - 1, 0))}
                disabled={activeStepIndex === 0}>
                PREVIOUS
              </Button>
              <span className="qam__section-nav-label">
                {getStepLabel(activeStep)}
              </span>
              <Button
                type="button"
                size="small"
                className="qam__section-nav-next"
                endIcon={<ChevronRightIcon fontSize="small" />}
                onClick={() =>
                  setActiveStepIndex((i) => Math.min(i + 1, steps.length - 1))
                }
                disabled={activeStepIndex === steps.length - 1}>
                Next
              </Button>
            </div>
          )}

          {activeStep &&
            activeStep.groups.map((group, groupIdx) => {
              const groupProgress = getStepProgress(group);
              const showSetAll = !viewOnly && groupIdx === 0;

              return (
                <div
                  className="qam__section"
                  key={`${activeStep.key}-${group.section.id}`}
                  style={
                    groupIdx < activeStep.groups.length - 1
                      ? { marginBottom: 16 }
                      : undefined
                  }>
                  <div className="qam__section-header">
                    {group.section.name}
                  </div>
                  <div className="qam__table-scroll">
                    <table className="qam__grid-table">
                      <thead>
                        <tr className="qam__thead-row">
                          <th className="qam__th qam__th--item">Item</th>
                          <th className="qam__th qam__th--compliance">
                            Score
                            {!viewOnly && (
                              <span className="qam__required">*</span>
                            )}
                          </th>
                          <th className="qam__th qam__th--remarks">Remarks</th>
                          <th className="qam__th qam__th--photo">Photo</th>
                        </tr>

                        {showSetAll && (
                          <tr className="qam__thead-row qam__thead-row--setall">
                            <th className="qam__th qam__th--setall-label">
                              <span className="qam__setall-label">
                                <DoneAllIcon sx={{ fontSize: 14 }} />
                                APPLY{" "}
                                {lowestScoreOption
                                  ? getScoreLabel(lowestScoreOption)
                                  : ""}
                                % TO REMAINING
                              </span>
                            </th>
                            <th className="qam__th qam__th--compliance">
                              <div className="qam__radio-group">
                                <label
                                  className="qam__radio-option qam__radio-option--compact"
                                  style={{ "--dot-color": "#43a047" }}>
                                  <input
                                    type="radio"
                                    value="yes"
                                    {...register("applyDefaultAll", {
                                      onChange: (e) =>
                                        handleApplyDefaultToAll(e.target.value),
                                    })}
                                  />
                                  <span
                                    className={`qam__radio-dot qam__radio-dot--compact${
                                      watchedApplyAll === "yes"
                                        ? " qam__radio-dot--checked"
                                        : ""
                                    }`}
                                  />
                                  <span>Yes</span>
                                </label>
                                <label
                                  className="qam__radio-option qam__radio-option--compact"
                                  style={{ "--dot-color": "#e53935" }}>
                                  <input
                                    type="radio"
                                    value="no"
                                    {...register("applyDefaultAll", {
                                      onChange: (e) =>
                                        handleApplyDefaultToAll(e.target.value),
                                    })}
                                  />
                                  <span
                                    className={`qam__radio-dot qam__radio-dot--compact${
                                      watchedApplyAll === "no"
                                        ? " qam__radio-dot--checked"
                                        : ""
                                    }`}
                                  />
                                  <span>No</span>
                                </label>
                              </div>
                            </th>
                            <th
                              className="qam__th qam__th--setall-note"
                              colSpan={2}>
                              Applies to unscored items in all categories
                            </th>
                          </tr>
                        )}

                        {showSetAll && (
                          <tr className="qam__thead-row qam__thead-row--setall">
                            <th className="qam__th qam__th--setall-label">
                              <span className="qam__setall-label">
                                <DoneAllIcon sx={{ fontSize: 14 }} />
                                SET ALL TO
                              </span>
                            </th>
                            <th className="qam__th qam__th--compliance">
                              <div className="qam__radio-group">
                                {scoreGradingOptions.map((option) => {
                                  const color = getScoreColor(option);
                                  const active = isAllSetTo(
                                    activeStep,
                                    option.id,
                                  );
                                  return (
                                    <button
                                      key={option.id}
                                      type="button"
                                      className={`qam__radio-option qam__radio-option--setall${
                                        active
                                          ? " qam__radio-option--active"
                                          : ""
                                      }`}
                                      style={{
                                        "--dot-color": color,
                                        color: active ? color : undefined,
                                      }}
                                      onClick={() =>
                                        handleSetAllInStep(
                                          activeStep,
                                          option.id,
                                        )
                                      }>
                                      <span
                                        className={`qam__radio-dot${
                                          active
                                            ? " qam__radio-dot--checked"
                                            : ""
                                        }`}
                                      />
                                      <span>{getScoreLabel(option)}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </th>
                            <th
                              className="qam__th qam__th--setall-note"
                              colSpan={2}>
                              {activeCategoryLabel
                                ? `Applies to all ${activeCategoryLabel} items in every section`
                                : "Applies to all items in every section"}
                            </th>
                          </tr>
                        )}
                      </thead>
                      <tbody>
                        {group.indices.map((index) => {
                          const { question } = flattenedItems[index];
                          const questionNumber =
                            (group.section.questions ?? []).findIndex(
                              (q) => q.id === question.id,
                            ) + 1;
                          const questionErrors = errors?.answers?.[index];
                          const selectedId =
                            watchedAnswers?.[index]?.score_grading_id;
                          const remarksRequired =
                            !isMaxScoreSelected(selectedId);
                          const scoreError =
                            !viewOnly && !!questionErrors?.score_grading_id;
                          const remarksError =
                            !viewOnly &&
                            remarksRequired &&
                            !!questionErrors?.remarks;
                          const photoError =
                            !viewOnly &&
                            remarksRequired &&
                            attachmentErrors[index];
                          const hasRowError =
                            scoreError || remarksError || !!photoError;

                          return (
                            <tr
                              key={`${question.id}-${activeStep.category ?? "general"}`}
                              className="qam__tr">
                              <td className="qam__td qam__td--item">
                                <p className="qam__question-text">
                                  <span className="qam__item-number">
                                    {questionNumber}.
                                  </span>{" "}
                                  {question.name}
                                </p>
                              </td>

                              <td
                                ref={getFirstErrorRef(hasRowError)}
                                className={`qam__td qam__td--compliance${
                                  scoreError ? " qam__td--error" : ""
                                }`}>
                                <div className="qam__radio-group">
                                  {scoreGradingOptions.map((option) => {
                                    const color = getScoreColor(option);
                                    const checked =
                                      String(selectedId ?? "") ===
                                      String(option.id);
                                    return (
                                      <label
                                        key={option.id}
                                        className="qam__radio-option"
                                        style={{
                                          "--dot-color": color,
                                          color: checked ? color : undefined,
                                        }}>
                                        <input
                                          type="radio"
                                          value={option.id}
                                          disabled={viewOnly}
                                          {...register(
                                            `answers.${index}.score_grading_id`,
                                          )}
                                        />
                                        <span
                                          className={`qam__radio-dot${
                                            checked
                                              ? " qam__radio-dot--checked"
                                              : ""
                                          }`}
                                        />
                                        <span>{getScoreLabel(option)}</span>
                                      </label>
                                    );
                                  })}
                                </div>
                                {scoreError && (
                                  <span className="qam__inline-error">
                                    <ReportProblemIcon sx={{ fontSize: 10 }} />
                                    {questionErrors.score_grading_id.message}
                                  </span>
                                )}
                              </td>

                              <td
                                className={`qam__td qam__td--remarks${
                                  remarksError ? " qam__td--error" : ""
                                }`}>
                                {!viewOnly && remarksRequired && (
                                  <span className="qam__remarks-label">
                                    Remarks
                                    <span className="qam__required">*</span>
                                  </span>
                                )}
                                <textarea
                                  className="qam__textarea"
                                  rows={2}
                                  placeholder="Enter remarks"
                                  readOnly={viewOnly}
                                  {...register(`answers.${index}.remarks`)}
                                />
                                {remarksError && (
                                  <span className="qam__inline-error">
                                    <ReportProblemIcon sx={{ fontSize: 10 }} />
                                    {questionErrors.remarks.message}
                                  </span>
                                )}
                              </td>

                              <td
                                className={`qam__td qam__td--photo${
                                  photoError ? " qam__td--error" : ""
                                }`}>
                                {!viewOnly && remarksRequired && (
                                  <span className="qam__remarks-label">
                                    Photo
                                    <span className="qam__required">*</span>
                                  </span>
                                )}
                                <PhotoCell
                                  viewOnly={viewOnly}
                                  existingAttachments={
                                    attachmentUrls[index] ?? []
                                  }
                                  newFiles={attachments[index] ?? []}
                                  onAddFiles={(files) =>
                                    handleAddAttachments(index, files)
                                  }
                                  onRemoveNewFile={(fileIdx) =>
                                    handleRemoveAttachment(index, fileIdx)
                                  }
                                  onView={setViewerAttachment}
                                />
                                {photoError && (
                                  <span className="qam__inline-error">
                                    <ReportProblemIcon sx={{ fontSize: 10 }} />
                                    {photoError}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="qam__tfoot-row">
                          <td className="qam__td qam__td--total" colSpan={2}>
                            Total Item - {groupProgress.answered}/
                            {groupProgress.total}
                          </td>
                          <td
                            className="qam__td qam__td--total-score"
                            colSpan={2}>
                            {groupProgress.score !== null
                              ? `${groupProgress.score.toFixed(2)}%`
                              : "-"}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })}

          <div className="qam__others">
            <div className="qam__others-header">Others</div>
            <div className="qam__others-body">
              <div className="qam__others-box qam__others-box--stacked">
                <span className="qam__others-label">
                  Good Points for Sanitation, Structural and Equipment
                  {!viewOnly && goodPointsRequired && (
                    <span className="qam__required">*</span>
                  )}
                </span>
                <input
                  type="text"
                  className="qam__others-input"
                  placeholder="Type here"
                  readOnly={viewOnly}
                  {...register("others.good_points")}
                />
                {!viewOnly && errors?.others?.good_points && (
                  <span className="qam__inline-error">
                    <ReportProblemIcon sx={{ fontSize: 10 }} />
                    {errors.others.good_points.message}
                  </span>
                )}
              </div>

              <div className="qam__others-box qam__others-box--stacked">
                <span className="qam__others-label">
                  Notes for Sanitation, Structural and Equipment
                </span>
                <input
                  type="text"
                  className="qam__others-input"
                  placeholder="Type here"
                  readOnly={viewOnly}
                  {...register("others.notes")}
                />
              </div>
            </div>
          </div>
        </form>
      </DialogContent>

      <DialogActions className="qam__footer">
        <div className="qam__footer-left">
          {!viewOnly && errorCount > 0 && (
            <span className="qam__error-summary">
              <ReportProblemIcon sx={{ fontSize: 13 }} />
              {errorCount} question{errorCount > 1 ? "s" : ""} need
              {errorCount === 1 ? "s" : ""} required info
            </span>
          )}

          {canSign &&
            (localSignature.signature_url ? (
              <div className="qam__sig-preview">
                <div className="qam__sig-thumb-frame">
                  <img
                    src={localSignature.signature_url}
                    alt="Signature"
                    className="qam__sig-thumb"
                  />
                </div>
                {localSignature.signed_at && (
                  <span className="qam__sig-meta">
                    Signed {new Date(localSignature.signed_at).toLocaleString()}
                  </span>
                )}
              </div>
            ) : localSignature.signature_refused ? (
              <span className="qam__sig-refused">
                <WarningAmberIcon sx={{ fontSize: 15 }} />
                <span>Signature refused</span>
              </span>
            ) : (
              <div className="qam__sig-actions">
                <button
                  className="qam__btn-sig-add"
                  type="button"
                  onClick={() => setSignatureDialogOpen(true)}>
                  <DrawIcon sx={{ fontSize: 15 }} />
                  <span>Add Signature</span>
                </button>
                <button
                  className="qam__btn-sig-refuse"
                  type="button"
                  onClick={() => setRefuseConfirmOpen(true)}>
                  <BlockIcon sx={{ fontSize: 15 }} />
                  <span>Refuse to Sign</span>
                </button>
              </div>
            ))}
        </div>
        <div className="qam__footer-right">
          <Button
            variant="text"
            onClick={onRequestClose}
            disabled={isBusy}
            className="qam__btn-close">
            CLOSE
          </Button>
          {!viewOnly && (
            <Button
              variant="outlined"
              onClick={handleSaveDraftClick}
              disabled={isBusy}
              className="qam__btn-draft">
              {activeAction === "draft" ? "Saving..." : "SAVE AS DRAFT"}
            </Button>
          )}
          {!viewOnly && (
            <Button
              variant="contained"
              onClick={handleSubmit(onValidSubmit, onInvalidSubmit)}
              disabled={isBusy}
              className="qam__btn-submit">
              {activeAction === "submit" ? "Submitting..." : "SUBMIT"}
            </Button>
          )}
        </div>
      </DialogActions>

      <ConfirmDialog
        open={confirmOpen}
        onClose={handleCancelConfirm}
        onConfirm={handleConfirmSubmit}
        title="Submit Checklist"
        message={`Are you sure you want to submit your answers for "${checklistDetail?.checklist?.name}"?`}
        confirmLabel="Submit"
        confirmVariant="success"
      />

      <ConfirmDialog
        open={draftConfirmOpen}
        onClose={handleCancelDraftConfirm}
        onConfirm={handleConfirmSaveDraft}
        title="Save as Draft"
        message={`Are you sure you want to save your progress for "${checklistDetail?.checklist?.name}" as draft? You can continue answering it later.`}
        confirmLabel="Save"
      />

      <AttachmentViewerDialog
        open={!!viewerAttachment}
        onClose={() => setViewerAttachment(null)}
        attachment={viewerAttachment}
      />

      <SignatureDialog
        open={signatureDialogOpen}
        onClose={() => setSignatureDialogOpen(false)}
        checklistId={checklistId}
        recordId={weeklyRecord?.id}
        onSignatureSaved={handleSignatureSaved}
      />

      <Dialog
        open={refuseConfirmOpen}
        onClose={() => setRefuseConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { className: "qam__confirm-paper" } }}>
        <div className="qam__confirm-body">
          <WarningAmberIcon className="qam__confirm-icon" />
          <p className="qam__confirm-title">Refuse to Sign?</p>
          <p className="qam__confirm-text">
            Are you sure you want to refuse to sign this weekly record? This
            action will be recorded and cannot be undone from here.
          </p>
        </div>
        <DialogActions className="qam__confirm-footer">
          <button
            className="qam__btn-confirm-cancel"
            onClick={() => setRefuseConfirmOpen(false)}
            disabled={isRefusing}
            type="button">
            Cancel
          </button>
          <button
            className="qam__btn-confirm-refuse"
            onClick={handleConfirmRefuse}
            disabled={isRefusing}
            type="button">
            {isRefusing ? (
              <CircularProgress size={14} sx={{ color: "#fff" }} />
            ) : (
              "Yes, Refuse"
            )}
          </button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const QAAnswerModal = ({
  open,
  onClose,
  onSaved,
  checklistId,
  checklistDetail,
  week,
  month,
  year,
  viewOnly = false,
  weeklyRecordId,
}) => {
  const {
    currentData: fetchedWeeklyRecordData,
    isFetching: isWeeklyRecordFetching,
  } = useGetMyChecklistWeeklyRecordQuery(
    { id: checklistId, recordId: weeklyRecordId },
    {
      skip: !open || !checklistId || !weeklyRecordId,
      refetchOnMountOrArgChange: true,
    },
  );

  const weeklyRecordData = weeklyRecordId ? fetchedWeeklyRecordData : undefined;

  // An answered week keeps the score gradings it was answered with, so a
  // later change in Score Grading doesn't change how it looks.
  const recordScoreGradingOptions = (
    weeklyRecordData?.data ?? weeklyRecordData
  )?.score_grading_options;
  const hasRecordScoreGradings =
    Array.isArray(recordScoreGradingOptions) &&
    recordScoreGradingOptions.length > 0;

  // Current score gradings are only needed for a new week, or an old
  // record saved before the backend started returning its own options.
  const needsCurrentScoreGradings =
    !weeklyRecordId || (!!weeklyRecordData && !hasRecordScoreGradings);

  const { data: scoreGradingData, isFetching: isScoreGradingFetching } =
    useGetScoreGradingsQuery(undefined, {
      skip: !open || !needsCurrentScoreGradings,
      refetchOnMountOrArgChange: true,
    });

  const { data: guidelinesData } = useGetGuidelinesQuery(
    { status: "active", per_page: 100 },
    { skip: !open },
  );

  const rawScoreGradingOptions = hasRecordScoreGradings
    ? recordScoreGradingOptions
    : !needsCurrentScoreGradings
      ? []
      : Array.isArray(scoreGradingData?.data?.data)
        ? scoreGradingData.data.data
        : Array.isArray(scoreGradingData?.data)
          ? scoreGradingData.data
          : [];

  // Each saved answer keeps the percentage it was graded with. Use that for
  // its score grading, so an answered week still shows (and totals) the old
  // value even if the backend sends the current score gradings.
  const savedGradings = new Map();
  (weeklyRecordData?.data ?? weeklyRecordData)?.sections?.forEach((section) =>
    section?.questions?.forEach((question) => {
      const answers = question?.answers;
      if (!answers) return;
      const list =
        answers.score_grading_id !== undefined
          ? [answers]
          : Object.values(answers);
      list.forEach((answer) => {
        if (answer?.score_grading_id != null && answer?.percentage != null) {
          savedGradings.set(String(answer.score_grading_id), answer);
        }
      });
    }),
  );

  const scoreGradingOptions = rawScoreGradingOptions
    .map((option) => {
      const saved = savedGradings.get(String(option.id));
      return saved
        ? {
            ...option,
            percentage: saved.percentage,
            layer: saved.layer ?? option.layer,
            description: saved.description ?? option.description,
          }
        : option;
    })
    .sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));

  const showLoading =
    (weeklyRecordId ? isWeeklyRecordFetching : false) || isScoreGradingFetching;

  const formKey = `${checklistId ?? "none"}-${weeklyRecordId ?? "none"}-${
    viewOnly ? "view" : "answer"
  }-${weeklyRecordData ? "loaded" : "pending"}`;

  const weeklyRecord = weeklyRecordData?.data ?? weeklyRecordData;

  const areaName = String(
    checklistDetail?.area?.name ??
      weeklyRecord?.area?.name ??
      checklistDetail?.checklist?.name ??
      "",
  ).toUpperCase();

  const allGuidelines = Array.isArray(guidelinesData?.data?.data)
    ? guidelinesData.data.data
    : Array.isArray(guidelinesData?.data)
      ? guidelinesData.data
      : [];

  const checklistGuidelines = allGuidelines.filter(
    (guideline) =>
      guideline.applies_to_all ||
      (guideline.checklists ?? []).some(
        (checklist) =>
          String(checklist.id) === String(checklistDetail?.checklist?.id),
      ),
  );

  const guidelines = weeklyRecord?.guidelines?.length
    ? weeklyRecord.guidelines
    : checklistGuidelines;

  const unsavedRef = useRef(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const requestClose = () => {
    if (unsavedRef.current) setDiscardConfirmOpen(true);
    else onClose();
  };
  const handleConfirmDiscard = () => {
    setDiscardConfirmOpen(false);
    onClose();
  };

  const [guidelineMenuAnchor, setGuidelineMenuAnchor] = useState(null);
  const [selectedGuideline, setSelectedGuideline] = useState(null);
  const [guidelineFileDialogOpen, setGuidelineFileDialogOpen] = useState(false);

  const handleGuidelineClick = (e) => {
    if (guidelines.length === 0) return;
    if (guidelines.length === 1) {
      setSelectedGuideline(guidelines[0]);
      setGuidelineFileDialogOpen(true);
      return;
    }
    setGuidelineMenuAnchor(e.currentTarget);
  };

  // Track the header height so the section nav can stick right below it
  const headerObserverRef = useRef(null);
  const headerRef = useCallback((node) => {
    headerObserverRef.current?.disconnect();
    headerObserverRef.current = null;
    if (!node?.parentElement) return;
    const paper = node.parentElement;
    const update = () =>
      paper.style.setProperty("--qam-header-h", `${node.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    headerObserverRef.current = observer;
  }, []);

  const handleGuidelineMenuClose = () => setGuidelineMenuAnchor(null);

  const handleSelectGuideline = (guideline) => {
    setSelectedGuideline(guideline);
    setGuidelineFileDialogOpen(true);
    handleGuidelineMenuClose();
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={(e, reason) => {
          // MUI v9 dropped disableEscapeKeyDown, so Esc is blocked here
          if (reason === "backdropClick" || reason === "escapeKeyDown") return;
          requestClose();
        }}
        maxWidth="lg"
        fullWidth
        slotProps={{ paper: { className: "qam__paper" } }}>
        <div className="qam__header" ref={headerRef}>
          <div className="qam__header-top">
            <div className="qam__header-title">
              {viewOnly ? (
                <VisibilityIcon className="qam__header-icon" />
              ) : (
                <ChecklistIcon className="qam__header-icon" />
              )}
              <span>{viewOnly ? "View Checklist" : "Answer Checklist"}</span>
            </div>
            <IconButton
              className="qam__close"
              onClick={requestClose}
              size="small">
              <CloseIcon fontSize="small" />
            </IconButton>
          </div>
          <div
            className="qam__header-sub"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto 1fr",
              alignItems: "center",
              columnGap: 16,
            }}>
            <span className="qam__name-value">{areaName}</span>
            <span className="qam__name-value" style={{ textAlign: "center" }}>
              {checklistDetail?.checklist?.name}
            </span>
            <Button
              variant="outlined"
              size="small"
              startIcon={<MenuBookIcon fontSize="small" />}
              className="qam__btn-guideline"
              style={{ justifySelf: "end" }}
              onClick={handleGuidelineClick}
              disabled={guidelines.length === 0}>
              VIEW GUIDELINE
            </Button>
          </div>
        </div>

        <Menu
          anchorEl={guidelineMenuAnchor}
          open={Boolean(guidelineMenuAnchor)}
          onClose={handleGuidelineMenuClose}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}>
          {guidelines.map((guideline) => (
            <MenuItem
              key={guideline.id}
              onClick={() => handleSelectGuideline(guideline)}>
              {guideline.title}
            </MenuItem>
          ))}
        </Menu>

        {showLoading ? (
          <>
            <DialogContent className="qam__content">
              <ChecklistSkeleton />
            </DialogContent>
            <LoadingFooter viewOnly={viewOnly} onClose={onClose} />
          </>
        ) : (
          <QAAnswerForm
            key={formKey}
            checklistId={checklistId}
            checklistDetail={checklistDetail}
            week={week}
            month={month}
            year={year}
            viewOnly={viewOnly}
            weeklyRecordData={weeklyRecordData}
            scoreGradingOptions={scoreGradingOptions}
            onClose={onClose}
            onRequestClose={requestClose}
            unsavedRef={unsavedRef}
            onSaved={onSaved}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={discardConfirmOpen}
        onClose={() => setDiscardConfirmOpen(false)}
        onConfirm={handleConfirmDiscard}
        title="Discard changes?"
        message="Your answers and photos are not saved yet. Closing now will remove them."
        confirmLabel="Discard"
        cancelLabel="Keep answering"
      />

      <GuidelineFileDialog
        open={guidelineFileDialogOpen}
        onClose={() => setGuidelineFileDialogOpen(false)}
        fileUrl={selectedGuideline?.file_url}
        filename={selectedGuideline?.filename}
      />
    </>
  );
};

export default QAAnswerModal;
