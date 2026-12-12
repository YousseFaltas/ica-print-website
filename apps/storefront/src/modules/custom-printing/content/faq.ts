export type CustomPrintingFaqItem = {
  id: string
  question: string
  answer: string
}

export const customPrintingFaq: CustomPrintingFaqItem[] = [
  {
    id: "file-formats",
    question: "What file formats are supported?",
    answer: "You can select one STL (.stl) file at a time, up to 25 MB.",
  },
  {
    id: "upload",
    question: "How do I upload my 3D model?",
    answer:
      "Drag your STL file into the upload area or select Choose STL file. The page shows the file name and size after you select it. The file stays on your device during this preview.",
  },
  {
    id: "materials",
    question: "What materials are available?",
    answer:
      "Material options will appear in the print configurator when it becomes available.",
  },
  {
    id: "color",
    question: "Can I choose the color of my model?",
    answer:
      "Color selection is planned for the print configurator. Available colors may depend on the material.",
  },
  {
    id: "quality",
    question: "What is printing quality?",
    answer:
      "Print quality controls how fine the printed layers are. Finer layers can make surfaces look smoother and may take longer to print.",
  },
  {
    id: "infill",
    question: "What is infill density?",
    answer:
      "Infill density describes how much of the interior is filled with material. Higher infill generally uses more material.",
  },
  {
    id: "pricing",
    question: "How is the printing price calculated?",
    answer:
      "The planned quote will use your model, print settings, and quantity. Pricing will become available when the quote feature launches.",
  },
  {
    id: "quantity",
    question: "Can I order multiple copies of the same model?",
    answer:
      "Quantity selection is planned for the print configurator. Custom print ordering is coming later.",
  },
  {
    id: "turnaround",
    question: "How long does 3D printing take?",
    answer:
      "Print time depends on the model, settings, and quantity. Turnaround estimates will be available once confirmed.",
  },
  {
    id: "printability",
    question: "What happens if my model cannot be printed?",
    answer:
      "You may need to revise the model and select the updated STL file. Printability checks will be part of a later phase.",
  },
]
